import chromadb
from app.config import settings
 
client = chromadb.PersistentClient(path=settings.chroma_db_path)
 
def index_original_clauses(doc_id: str, clauses: list[dict]):
    col_name = f"contract_{doc_id.replace('-', '_').lower()}"
    try:
        client.delete_collection(col_name)
    except Exception:
        pass
    collection = client.create_collection(name=col_name)
    collection.add(
        ids=[c["section_number"] for c in clauses],
        documents=[f"Section {c['section_number']}: {c['text']}" for c in clauses],
        metadatas=[{"section_number": c["section_number"], "title": c["section_title"]} for c in clauses]
    )
    return collection
 
def find_related_clauses(doc_id: str, changed_section: str, query_text: str, top_k: int = 3) -> list[dict]:
    col_name = f"contract_{doc_id.replace('-', '_').lower()}"
    collection = client.get_collection(name=col_name)
    results = collection.query(query_texts=[query_text], n_results=top_k + 1)
 
    linked = []
    for meta, doc_txt in zip(results["metadatas"][0], results["documents"][0]):
        if meta["section_number"] != changed_section:
            linked.append({
                "section_number": meta["section_number"],
                "section_title": meta["title"],
                "excerpt": doc_txt
            })
    return linked[:top_k]
