import anthropic
from django.conf import settings

SYSTEM = "You are a helpful study assistant. Use simple words."

def ask_ai(prompt):
    """Send one prompt to the AI and return its answer as text."""
    if settings.AI_PRACTICE_MODE:
        return "Practice mode: the AI answer will appear here."

    client = anthropic.Anthropic()
    response = client.messages.create(
        model=settings.AI_MODEL,
        max_tokens=2000,
        output_config={"effort": "low"},
        system=SYSTEM,
        messages=[{"role": "user", "content": prompt}],
    )
    return get_text(response)

def get_text(response):
    text = ""
    for block in response.content:
        if block.type == "text":
            text += block.text
    return text