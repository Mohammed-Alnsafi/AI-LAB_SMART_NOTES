from django.core.management.base import BaseCommand

from notes.ai import ask_all_notes

# Each line has a question and the words a good answer must contain.
CASES = [
    ("Who will design the home page?", "Sara"),
    ("When must the first version of the website be ready?", "20 March"),
    ("Which dictionary method returns None when a key is missing?", "get"),
    ("How much does the website cost?", "do not say"),
]

class Command(BaseCommand):
    help = "Ask the AI some questions and check the answers."

    def handle(self, *args, **options):
        passed = 0
        for question, expected in CASES:
            answer = ask_all_notes(question)
            if expected.lower() in answer.lower():
                passed += 1
                self.stdout.write(f"PASS  {question}")
            else:
                self.stdout.write(f"FAIL  {question}")
                self.stdout.write(f"      Answer: {answer}")
        self.stdout.write(f"{passed} of {len(CASES)} passed")