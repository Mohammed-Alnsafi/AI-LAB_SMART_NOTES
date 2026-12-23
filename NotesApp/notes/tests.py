from django.test import TestCase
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