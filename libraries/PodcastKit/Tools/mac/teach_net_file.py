"""Writes the file of a net for the phone, which `AdNetFile.swift` reads: the eight signs "ADNET 1"
and a line end, the length of a JSON head as four bytes (little endian), the head, and the numbers.

The head is what the net says about itself, with a list "tables": the name, the rows, the columns,
the kind and the place (counted from the end of the head) of every table that follows. The kinds:

  i8    a scale for each row as four bytes, then the numbers divided by it, from -127 to 127
  f16   half-precision numbers
  u32   whole numbers of four bytes
  text  one row of letters

The tables need numpy; reading a head does not."""
import json
import os
import struct
import tempfile

MAGIC = b"ADNET 1\n"


def small(matrix):
    """A big table as whole numbers, a quarter of its size in memory."""
    import numpy as np
    matrix = np.asarray(matrix, np.float32)
    scale = np.abs(matrix).max(axis=1) / 127
    numbers = np.round(matrix / np.where(scale > 0, scale, 1)[:, None]).astype(np.int8)
    return "i8", matrix.shape, scale.astype("<f4").tobytes() + numbers.tobytes()


def fine(matrix):
    """A table as half-precision numbers. One row of numbers is a table with one row."""
    import numpy as np
    matrix = np.atleast_2d(np.asarray(matrix, np.float32))
    return "f16", matrix.shape, matrix.astype("<f2").tobytes()


def whole(numbers):
    """Whole numbers from 0 up to 2^32, one in each row."""
    import numpy as np
    numbers = np.asarray(numbers).astype("<u4")
    return "u32", (len(numbers), 1), numbers.tobytes()


def text(lines):
    data = "\n".join(lines).encode("utf-8")
    return "text", (1, len(data)), data


def contents(head, tables):
    """The bytes of the file. `tables` are the names with what the functions above gave."""
    listed, body = [], []
    at = 0
    for name, (kind, shape, data) in tables.items():
        listed.append({"name": name, "rows": int(shape[0]), "columns": int(shape[1]), "kind": kind,
                       "at": at})
        body.append(data)
        at += len(data)
    top = json.dumps(dict(head, tables=listed), separators=(",", ":"), sort_keys=True).encode("utf-8")
    return MAGIC + struct.pack("<I", len(top)) + top + b"".join(body)


def head_of(data):
    """The head of a file's bytes. Raises ValueError when it is no such file."""
    start = len(MAGIC) + 4
    if len(data) < start or data[:len(MAGIC)] != MAGIC:
        raise ValueError("it is not a net's file")
    length, = struct.unpack("<I", data[len(MAGIC):start])
    if start + length > len(data):
        raise ValueError("it is cut short")
    head = json.loads(data[start:start + length])
    if not isinstance(head, dict):
        raise ValueError("its head is not an object")
    tables = head.get("tables")
    if not isinstance(tables, list) or not tables:
        raise ValueError("its head lists no tables")
    if any(end_of(table) > len(data) - start - length for table in tables):
        raise ValueError("it is cut short")
    return head


def end_of(table):
    """Where a table of the head's list ends, counted from the end of the head."""
    try:
        rows, columns, at = (table[name] for name in ("rows", "columns", "at"))
        size = {"i8": 4 * rows + rows * columns, "f16": 2 * rows * columns, "u32": 4 * rows,
                "text": columns}[table["kind"]]
        return at + size
    except (KeyError, TypeError):
        raise ValueError("its head has a table that is not one")


def tables_of(data):
    """The head of a file's bytes and its tables by name: arrays of numbers, and lists of lines."""
    import numpy as np
    head = head_of(data)
    start = len(MAGIC) + 4 + struct.unpack("<I", data[len(MAGIC):len(MAGIC) + 4])[0]
    found = {}
    for table in head["tables"]:
        rows, columns, at = table["rows"], table["columns"], start + table["at"]
        if table["kind"] == "i8":
            scale = np.frombuffer(data, "<f4", rows, at)
            numbers = np.frombuffer(data, np.int8, rows * columns, at + 4 * rows).reshape(rows, columns)
            found[table["name"]] = numbers * scale[:, None]
        elif table["kind"] == "f16":
            numbers = np.frombuffer(data, "<f2", rows * columns, at).reshape(rows, columns)
            found[table["name"]] = numbers.astype(np.float32)
        elif table["kind"] == "u32":
            found[table["name"]] = np.frombuffer(data, "<u4", rows, at)
        else:
            found[table["name"]] = data[at:at + columns].decode("utf-8").split("\n")
    return head, found


def write(path, data):
    """Writes the bytes through a second file, so a net is never half there."""
    handle, temporary = tempfile.mkstemp(dir=os.path.dirname(os.path.abspath(path)), prefix=".net-")
    try:
        with os.fdopen(handle, "wb") as f:
            f.write(data)
        os.replace(temporary, path)
    except BaseException:
        os.unlink(temporary)
        raise
