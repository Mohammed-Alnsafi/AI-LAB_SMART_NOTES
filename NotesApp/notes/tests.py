from django.test import TestCase, override_settings
from django.urls import reverse
from .models import Note


class NoteTests(TestCase):
    def setUp(self):
        self.note = Note.objects.create(title="Python lists", body="A list keeps items in order.")

    def test_list_page_shows_the_note(self):
        response = self.client.get(reverse("note_list"))
        self.assertContains(response, "Python lists")

    def test_detail_page_shows_the_body(self):
        response = self.client.get(reverse("note_detail", args=[self.note.pk]))
        self.assertContains(response, "A list keeps items in order.")
        self.assertContains(
            response,
            f'href="{reverse("note_edit", args=[self.note.pk])}">Edit</a> | '
            f'<a href="{reverse("note_delete", args=[self.note.pk])}">Delete</a>',
        )

    def test_list_search_matches_title_or_body(self):
        body_match = Note.objects.create(
            title="Django notes",
            body="Python is useful.",
        )
        unrelated = Note.objects.create(
            title="Gardening",
            body="Grow herbs.",
        )
        response = self.client.get(reverse("note_list"), {"q": "Python"})
        self.assertContains(response, self.note.title)
        self.assertContains(response, body_match.title)
        self.assertNotContains(response, unrelated.title)        


    def test_can_create_a_note(self):
        self.client.post(reverse("note_create"), {"title": "Django", "body": "A web framework."})
        self.assertTrue(Note.objects.filter(title="Django").exists()) 

    def test_can_edit_a_note(self):
        detail_url = reverse("note_detail", args=[self.note.pk])
        edit_url = reverse("note_edit", args=[self.note.pk])

        self.assertContains(self.client.get(detail_url), f'href="{edit_url}">Edit</a>')
        response = self.client.get(edit_url)
        self.assertEqual(response.context["form"]["title"].value(), self.note.title)

        response = self.client.post(
            edit_url,
            {"title": "Updated Python lists", "body": "Updated body."},
        )
        self.assertRedirects(response, detail_url)
        self.note.refresh_from_db()
        self.assertEqual(self.note.title, "Updated Python lists")
        self.assertEqual(self.note.body, "Updated body.")

    def test_cancel_link_appears_only_when_editing(self):
        edit_response = self.client.get(reverse("note_edit", args=[self.note.pk]))
        self.assertContains(
            edit_response,
            f'href="{reverse("note_detail", args=[self.note.pk])}">Cancel</a>',
        )

        create_response = self.client.get(reverse("note_create"))
        self.assertNotContains(create_response, ">Cancel</a>")

    def test_get_delete_page_does_not_delete_the_note(self):
        response = self.client.get(reverse("note_delete", args=[self.note.pk]))
        self.assertContains(response, self.note.title)
        self.assertTrue(Note.objects.filter(pk=self.note.pk).exists())

    def test_post_deletes_the_note_and_redirects_to_list(self):
        response = self.client.post(reverse("note_delete", args=[self.note.pk]))
        self.assertRedirects(response, reverse("note_list"))
        self.assertFalse(Note.objects.filter(pk=self.note.pk).exists())


@override_settings(AI_PRACTICE_MODE=True)
class AIFeatureTests(TestCase):
    def setUp(self):
        self.note = Note.objects.create(title="Python lists", body="A list keeps items in order.")

    def test_summarize_saves_the_answer(self):
        self.client.post(reverse("note_summarize", args=[self.note.pk]))
        self.note.refresh_from_db()
        self.assertIn("Practice mode", self.note.summary)

    def test_ask_all_notes_shows_the_answer(self):
        response = self.client.post(reverse("ask_notes"), {"question": "What is a list?"})
        self.assertContains(response, "Practice mode")

    def test_ask_about_a_note_shows_the_answer(self):
        response = self.client.post(reverse("note_ask", args=[self.note.pk]), {"question": "What is a list?"})
        self.assertContains(response, "Practice mode")

    def test_suggest_tags_saves_the_tags(self):
        self.client.post(reverse("note_tags", args=[self.note.pk]))
        self.note.refresh_from_db()
        self.assertEqual(self.note.tags, "practice, mode")

    def test_quiz_shows_questions_and_hidden_answers(self):
        response = self.client.post(reverse("note_quiz", args=[self.note.pk]))
        self.assertContains(response, "Practice question?")
        self.assertContains(response, "Show answer")
