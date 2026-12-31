"""Minimal stdlib reader for classic-layout HDF5 / netCDF-4 files (no h5py or netCDF4 dependency).

Covers what scripts/sea_temp.py needs from NOAA PSL's sst.mon.ltm.1991-2020.nc:
superblock version 0, version-1 object headers (with continuation blocks), groups
stored as symbol tables, contiguous or chunked datasets (version-1 B-tree chunk
index), the shuffle and deflate filters, little-endian float32/float64/int16/int32.
Anything else raises NotImplementedError instead of guessing.

    f = H5File(path)
    lat = f.read("lat")                 # whole small dataset as a flat list
    chunk = f.read_chunk("sst", (3, 0, 0))   # one chunk, decoded, as a flat list

Checked against netCDF4-python on the PSL file (see docs/data-changes/2026-12-31-sea-temperature.md).
"""
import struct, zlib
from array import array

SIG = b"\x89HDF\r\n\x1a\n"


class H5File:
    def __init__(self, path):
        self.buf = open(path, "rb").read()
        b = self.buf
        if b[:8] != SIG:
            raise ValueError(f"{path}: not an HDF5 file")
        if b[8] != 0:
            raise NotImplementedError(f"superblock version {b[8]}")
        self.so, self.sl = b[13], b[14]
        if (self.so, self.sl) != (8, 8):
            raise NotImplementedError("only 8-byte offsets and lengths")
        # root group symbol table entry follows base/free-space/EOF/driver addresses
        root = 24 + 4 * 8
        self.root_oh = self._u64(root + 8)
        self.objects = self._group(self.root_oh)

    # ---- primitives
    def _u(self, fmt, off):
        return struct.unpack_from("<" + fmt, self.buf, off)[0]

    def _u64(self, off):
        return self._u("Q", off)

    # ---- object headers
    def _messages(self, addr):
        b = self.buf
        if b[addr:addr + 4] == b"OHDR":
            return self._messages_v2(addr)
        if b[addr] != 1:
            raise NotImplementedError(f"object header version {b[addr]} at {addr}")
        nmsg = self._u("H", addr + 2)
        size = self._u("I", addr + 8)
        blocks = [(addr + 16, size)]
        out = []
        while blocks and len(out) < nmsg:
            start, length = blocks.pop(0)
            p = start
            while p + 8 <= start + length and len(out) < nmsg:
                mtype, msize = self._u("H", p), self._u("H", p + 2)
                data = p + 8
                if mtype == 0x10:  # continuation
                    blocks.append((self._u64(data), self._u64(data + 8)))
                out.append((mtype, data, msize))
                p = data + msize
        return out

    def _messages_v2(self, addr):
        """Version-2 object header ("OHDR"): 1-byte types, optional creation-order field."""
        b = self.buf
        if b[addr + 4] != 2:
            raise NotImplementedError(f"OHDR version {b[addr + 4]}")
        flags = b[addr + 5]
        p = addr + 6 + (16 if flags & 0x20 else 0) + (4 if flags & 0x10 else 0)
        width = 1 << (flags & 3)
        size = int.from_bytes(b[p:p + width], "little")
        p += width
        hdr = 4 + (2 if flags & 0x04 else 0)
        blocks, out = [(p, size)], []
        while blocks:
            start, length = blocks.pop(0)
            q, end = start, start + length
            while q + hdr <= end:
                mtype, msize = b[q], self._u("H", q + 1)
                data = q + hdr
                if mtype == 0x10:  # continuation: block is "OCHK" + messages + 4-byte checksum
                    caddr, clen = self._u64(data), self._u64(data + 8)
                    if b[caddr:caddr + 4] != b"OCHK":
                        raise ValueError("bad continuation block")
                    blocks.append((caddr + 4, clen - 8))
                out.append((mtype, data, msize))
                q = data + msize
        return out

    def _links(self, msgs):
        """Hard links stored compactly as Link messages (0x06) in a new-style group."""
        names = {}
        for t, d, _ in msgs:
            if t == 0x02:  # link info: a defined fractal heap address means dense storage
                flags = self.buf[d + 1]
                heap = self._u64(d + 2 + (8 if flags & 1 else 0))
                if heap != 0xFFFFFFFFFFFFFFFF:
                    raise NotImplementedError("dense link storage")
            if t != 0x06:
                continue
            b, p = self.buf, d + 2
            flags = b[d + 1]
            ltype = 0
            if flags & 0x08:
                ltype = b[p]
                p += 1
            if flags & 0x04:
                p += 8
            if flags & 0x10:
                p += 1
            w = 1 << (flags & 3)
            nlen = int.from_bytes(b[p:p + w], "little")
            p += w
            name = b[p:p + nlen].decode()
            p += nlen
            if ltype != 0:
                raise NotImplementedError(f"link type {ltype} for {name}")
            names[name] = self._u64(p)
        return names

    def _group(self, oh):
        all_msgs = self._messages(oh)
        msgs = {t: d for t, d, _ in all_msgs}
        if 0x11 not in msgs:
            if any(t == 0x06 or t == 0x02 for t, _, _ in all_msgs):
                return self._links(all_msgs)
            raise NotImplementedError("group without a symbol table message")
        btree, heap = self._u64(msgs[0x11]), self._u64(msgs[0x11] + 8)
        if self.buf[heap:heap + 4] != b"HEAP":
            raise ValueError("bad local heap")
        heap_data = self._u64(heap + 24)
        names = {}
        for snod in self._btree_children(btree, 0):
            if self.buf[snod:snod + 4] != b"SNOD":
                raise ValueError("bad symbol node")
            n = self._u("H", snod + 6)
            for k in range(n):
                e = snod + 8 + k * 40
                name_off, obj = self._u64(e), self._u64(e + 8)
                s = heap_data + name_off
                name = self.buf[s:self.buf.index(b"\0", s)].decode()
                names[name] = obj
        return names

    def _btree_children(self, addr, want_type):
        """Level-0 children of a version-1 B-tree (group nodes)."""
        b = self.buf
        if b[addr:addr + 4] != b"TREE" or b[addr + 4] != want_type:
            raise ValueError("bad B-tree node")
        level, used = b[addr + 5], self._u("H", addr + 6)
        p = addr + 8 + 16
        kl = 8  # group key: heap offset (length)
        out = []
        p += kl
        for _ in range(used):
            child = self._u64(p)
            out.extend([child] if level == 0 else self._btree_children(child, want_type))
            p += 8 + kl
        return out

    # ---- datasets
    def info(self, name):
        oh = self.objects[name]
        info = {"filters": []}
        for t, d, size in self._messages(oh):
            if t == 0x01:  # dataspace
                ver, rank, flags = self.buf[d], self.buf[d + 1], self.buf[d + 2]
                start = d + (8 if ver == 1 else 4)
                info["shape"] = tuple(self._u64(start + 8 * i) for i in range(rank))
            elif t == 0x03:  # datatype
                cls = self.buf[d] & 0x0F
                bits0 = self.buf[d + 1]
                esize = self._u("I", d + 4)
                if bits0 & 1:
                    raise NotImplementedError("big-endian data")
                if cls == 1:
                    code = {4: "f", 8: "d"}[esize]
                elif cls == 0:
                    signed = bool(bits0 & 0x08)
                    code = {2: "h", 4: "i"}[esize] if signed else {2: "H", 4: "I"}[esize]
                else:
                    raise NotImplementedError(f"datatype class {cls}")
                info["code"], info["esize"] = code, esize
            elif t == 0x08:  # layout
                if self.buf[d] != 3:
                    raise NotImplementedError(f"layout message version {self.buf[d]}")
                cls = self.buf[d + 1]
                if cls == 1:
                    info["layout"] = "contiguous"
                    info["addr"], info["size"] = self._u64(d + 2), self._u64(d + 10)
                elif cls == 2:
                    dims = self.buf[d + 2]
                    info["layout"] = "chunked"
                    info["btree"] = self._u64(d + 3)
                    info["chunk"] = tuple(self._u("I", d + 11 + 4 * i) for i in range(dims - 1))
                else:
                    raise NotImplementedError(f"layout class {cls}")
            elif t == 0x0B:  # filter pipeline
                ver, nf = self.buf[d], self.buf[d + 1]
                p = d + (8 if ver == 1 else 2)
                for _ in range(nf):
                    fid = self._u("H", p)
                    if ver == 1 or fid >= 256:
                        nlen = self._u("H", p + 2)
                        ncv = self._u("H", p + 6)
                        p += 8 + ((nlen + 7) // 8 * 8 if ver == 1 else nlen)
                    else:
                        ncv = self._u("H", p + 4)
                        p += 6
                    p += 4 * ncv + (4 if ver == 1 and ncv % 2 else 0)
                    info["filters"].append(fid)
        return info

    def _decode(self, raw, info, mask=0):
        for k, fid in reversed(list(enumerate(info["filters"]))):
            if mask & (1 << k):
                continue
            if fid == 1:
                raw = zlib.decompress(raw)
            elif fid == 2:
                n, es = len(raw) // info["esize"], info["esize"]
                out = bytearray(len(raw))
                for j in range(es):
                    out[j::es] = raw[j * n:(j + 1) * n]
                raw = bytes(out)
            else:
                raise NotImplementedError(f"filter {fid}")
        a = array(info["code"])
        a.frombytes(raw)
        return a

    def read(self, name):
        info = self.info(name)
        if info["layout"] != "contiguous" or info["filters"]:
            raise NotImplementedError(f"{name}: read() handles contiguous, unfiltered data only")
        return self._decode(self.buf[info["addr"]:info["addr"] + info["size"]], info).tolist()

    def chunks(self, name):
        """{chunk offset tuple: (address, stored size, filter mask)} from the chunk B-tree."""
        info = self.info(name)
        if info["layout"] != "chunked":
            raise NotImplementedError(f"{name} is not chunked")
        rank = len(info["shape"])
        out = {}

        def walk(addr):
            b = self.buf
            if b[addr:addr + 4] != b"TREE" or b[addr + 4] != 1:
                raise ValueError("bad chunk B-tree node")
            level, used = b[addr + 5], self._u("H", addr + 6)
            kl = 8 + 8 * (rank + 1)
            p = addr + 24
            for _ in range(used):
                size, mask = self._u("I", p), self._u("I", p + 4)
                off = tuple(self._u64(p + 8 + 8 * i) for i in range(rank))
                child = self._u64(p + kl)
                if level == 0:
                    out[off] = (child, size, mask)
                else:
                    walk(child)
                p += kl + 8
        walk(info["btree"])
        return info, out

    def read_chunk(self, name, offset):
        info, idx = self.chunks(name)
        addr, size, mask = idx[tuple(offset)]
        return self._decode(self.buf[addr:addr + size], info, mask)
