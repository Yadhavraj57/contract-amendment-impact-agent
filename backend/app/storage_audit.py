import httpx
import truststore
truststore.inject_into_ssl()
 
from datetime import datetime, timezone
from supabase import create_client
from supabase.lib.client_options import SyncClientOptions
from app.config import settings
 
_http_client = httpx.Client(timeout=httpx.Timeout(30.0, connect=20.0))
supabase = create_client(
    settings.supabase_url,
    settings.supabase_service_role_key,
    options=SyncClientOptions(httpx_client=_http_client, storage_client_timeout=30),
)
 
def upload_to_bucket(bucket: str, filename: str, file_bytes: bytes) -> str:
    ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    storage_path = f"{ts}_{filename}"
    supabase.storage.from_(bucket).upload(storage_path, file_bytes)
    return storage_path
 
def save_audit_decision(payload: dict) -> dict:
    res = supabase.table("amendment_audit_logs").insert(payload).execute()
    return res.data[0] if res.data else payload
 
def upsert_baseline_contract(doc_id: str, title: str, file_name: str, storage_path: str, parsed_clauses: list[dict]) -> dict:
    record = {
        "doc_id": doc_id,
        "title": title,
        "file_name": file_name,
        "storage_path": storage_path,
        "parsed_clauses": parsed_clauses,
        "access_level": "internal",
    }
    res = supabase.table("contracts").upsert(record, on_conflict="doc_id").execute()
    return res.data[0] if res.data else record
 
def list_baseline_contracts() -> list[dict]:
    res = (
        supabase.table("contracts")
        .select("doc_id, title, file_name, storage_path, created_at")
        .not_.is_("doc_id", "null")
        .order("created_at", desc=True)
        .execute()
    )
    return res.data or []
 
def get_baseline_contract(doc_id: str) -> dict | None:
    res = (
        supabase.table("contracts")
        .select("*")
        .eq("doc_id", doc_id)
        .maybe_single()
        .execute()
    )
    return res.data
