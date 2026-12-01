import json
from pydantic import BaseModel
from google import genai
from groq import Groq
from app.config import settings
 
class ImpactReport(BaseModel):
    risk_level: str
    what_changed: str
    why_it_matters: str
    recommended_teams: list[str]
 
def analyze_clause_impact(diff_item: dict, linked_clauses: list[dict]) -> dict:
    prompt = f"""
You are an enterprise legal and commercial contract impact analyst.
Analyze this contract amendment diff and return ONLY valid JSON matching:
{{"risk_level": "High|Medium|Cosmetic", "what_changed": "...", "why_it_matters": "...", "recommended_teams": ["Legal", "Privacy"]}}
 
Section: {diff_item['section_number']} - {diff_item['section_title']}
Original Text: {diff_item['original_text']}
Amended Text: {diff_item['amended_text']}
Linked Downstream Clauses: {json.dumps(linked_clauses)}
"""
    # Primary: Google Gemini
    if settings.gemini_api_key:
        try:
            g_client = genai.Client(api_key=settings.gemini_api_key)
            resp = g_client.models.generate_content(
                model="gemini-2.5-flash",
                contents=prompt,
                config={"response_mime_type": "application/json", "response_schema": ImpactReport}
            )
            return json.loads(resp.text)
        except Exception as e:
            print("Gemini fallback triggered:", e)
 
    # Fallback: Groq
    groq_client = Groq(api_key=settings.groq_api_key)
    chat = groq_client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[{"role": "user", "content": prompt}],
        response_format={"type": "json_object"}
    )
    return json.loads(chat.choices[0].message.content)
