from datetime import datetime, timezone
from supabase import create_client
from app.config import settings
 
supabase = create_client(settings.supabase_url, settings.supabase_service_role_key)
 
def upload_to_bucket(bucket: str, filename: str, file_bytes: bytes) -> str:
    ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    storage_path = f"{ts}_{filename}"
    supabase.storage.from_(bucket).upload(storage_path, file_bytes)
    return storage_path
 
def save_audit_decision(payload: dict) -> dict:
    res = supabase.table("amendment_audit_logs").insert(payload).execute()
    return res.data[0] if res.data else payload
