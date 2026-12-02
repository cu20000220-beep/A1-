"""Prepare and verify an offline, revision-locked FASHN source copy."""

import hashlib
import json
import os
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPOSITORY = HERE.parents[1]


class LocalTryOnError(Exception):
    """A fixed error code, safe to include in a report without private paths."""


def read_lock():
    return json.loads((HERE / "upstream-lock.json").read_text(encoding="utf-8"))


def sha256_file(path):
    result = hashlib.sha256()
    with Path(path).open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            result.update(chunk)
    return result.hexdigest()


def blob_hash(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()


def local_path(value):
    # URL inputs and Windows UNC shares are not local input files.
    raw = os.fspath(value)
    if "://" in raw or raw.startswith(("\\\\", "//")):
        raise LocalTryOnError("local_path_required")
    path = Path(raw).expanduser().absolute()
    for part in (path, *path.parents):
        if part.is_symlink():
            raise LocalTryOnError("symlink_not_allowed")
    return path.resolve()


def outside_repository(path):
    path = local_path(path)
    if path == REPOSITORY or REPOSITORY in path.parents:
        raise LocalTryOnError("output_must_be_outside_repository")
    return path


def atomic_json(path, data):
    path = Path(path)
    temporary = path.with_name(path.name + ".tmp")
    # Never follow an existing link when recording a local run.
    if path.is_symlink() or temporary.exists() or temporary.is_symlink():
        raise LocalTryOnError("unsafe_manifest_target")
    with temporary.open("x", encoding="utf-8") as target:
        json.dump(data, target, ensure_ascii=False, indent=2, allow_nan=False)
        target.write("\n")
    os.replace(temporary, path)


def expected_files(lock):
    return {path: value for path, value in lock["files"].items()
            if path not in lock["excluded"]}


def _check_file(path, expected_blob=None, expected_sha=None):
    path = local_path(path)
    if not path.is_file():
        raise LocalTryOnError("engine_file_missing")
    if path.stat().st_size > 2 * 1024 * 1024:
        raise LocalTryOnError("engine_source_too_large")
    data = path.read_bytes()
    valid = (hashlib.sha256(data).hexdigest() == expected_sha if expected_sha
             else blob_hash(data) == expected_blob)
    if not valid:
        raise LocalTryOnError("engine_source_hash_mismatch")
    return data


def verify_engine(engine_dir):
    engine = local_path(engine_dir)
    lock = read_lock()
    expected = expected_files(lock)
    if not engine.is_dir():
        raise LocalTryOnError("engine_not_prepared")
    observed = set()
    for path in engine.rglob("*"):
        if path.is_symlink():
            raise LocalTryOnError("symlink_not_allowed")
        if path.is_file():
            observed.add(path.relative_to(engine).as_posix())
    if observed != set(expected) | {"A1-PATCH.json"}:
        raise LocalTryOnError("unexpected_engine_files")
    for relative, info in expected.items():
        _check_file(engine / relative, info["gitBlobSha1"],
                    lock["patchedSha256"].get(relative))
    manifest = json.loads((engine / "A1-PATCH.json").read_text(encoding="utf-8"))
    if not isinstance(manifest, dict) or manifest.get("revision") != lock["upstream"]["revision"] or manifest.get("patchId") != lock["patchId"]:
        raise LocalTryOnError("engine_revision_mismatch")
    return {"revision": lock["upstream"]["revision"], "patchId": lock["patchId"],
            "patchedSha256": lock["patchedSha256"], "humanParserUsed": False}


def prepare_engine(upstream_source, destination):
    source, destination = local_path(upstream_source), outside_repository(destination)
    if destination.exists():
        raise LocalTryOnError("destination_already_exists")
    if source == destination or source in destination.parents or destination in source.parents:
        raise LocalTryOnError("source_destination_overlap")
    lock = read_lock()
    # Read every pinned file before writing anything. A changed source fails closed.
    original = {path: _check_file(source / path, info["gitBlobSha1"])
                for path, info in lock["files"].items()}
    patches = {path: _check_file(HERE / patch, expected_sha=lock["patchedSha256"][path])
               for path, patch in lock["patches"].items()}
    destination.mkdir(parents=True, exist_ok=False)
    try:
        for relative in expected_files(lock):
            target = destination / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(patches.get(relative, original[relative]))
        atomic_json(destination / "A1-PATCH.json", {
            "schema": "a1.fashn-prepared.v1", "revision": lock["upstream"]["revision"],
            "patchId": lock["patchId"], "source": lock["upstream"]["repository"],
            "license": "Apache-2.0", "mode": "flat-lay-maskless",
            "humanParserUsed": False, "patchedSha256": lock["patchedSha256"],
            "note": "Modified A1 adapter. Only flat-lay garments and segmentation-free mode."
        })
        return verify_engine(destination)
    except BaseException:
        # Only this newly created directory is removed on a failed preparation.
        shutil.rmtree(destination)
        raise


def check_weights(weights_dir):
    folder = local_path(weights_dir)
    observed, blockers = [], []
    for expected in read_lock()["weights"]:
        path = local_path(folder / expected["path"])
        present = path.is_file()
        if present and path.stat().st_size > 3 * 1024**3:
            blockers.append("weight_size_invalid:" + expected["path"])
            observed.append({"path": expected["path"], "present": True, "matched": False})
            continue
        digest = sha256_file(path) if present else None
        matched = present and digest == expected["sha256"]
        observed.append({"path": expected["path"], "present": present,
                         "sha256": digest, "expectedSha256": expected["sha256"],
                         "bytes": path.stat().st_size if present else 0,
                         "matched": matched})
        if not matched:
            blockers.append(("weight_hash_mismatch:" if present else "weight_missing:") + expected["path"])
    return observed, blockers
