import time

import anthropic
from dotenv import load_dotenv

load_dotenv()
client = anthropic.Anthropic()

PROMPT = "Explain what a Django model is, in 2 short sentences."

# Model name: price in dollars for 1 million tokens in, and 1 million tokens out.
MODELS = {
    "claude-opus-5-6": (4.00, 20.00),
    "claude-haiku-5-5": (0.10, 0.50),
}

for model, (price_in, price_out) in MODELS.items():
    start = time.perf_counter()
    response = client.messages.create(
        model=model,
        max_tokens=2000,
        messages=[{"role": "user", "content": PROMPT}],
    )
    seconds = time.perf_counter() - start

    usage = response.usage
    cost = (usage.input_tokens * price_in + usage.output_tokens * price_out) / 1_000_000

    print("==", model)
    for block in response.content:
        if block.type == "text":
            print(block.text)
    print(f"{seconds:.1f} seconds, ${cost:.5f} for one call, ${cost * 1000:.2f} for 1,000 calls")
    print()
