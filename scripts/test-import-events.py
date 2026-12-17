import runpy
import unittest
from pathlib import Path

convert = runpy.run_path(str(Path(__file__).with_name('import-events.py')))['convert']


class CompostCalendarTest(unittest.TestCase):
    def record(self, slug, title):
        date = '2027-03-20'
        return convert(dict(slug=slug, title=title, status='publish', timezone='America/New_York',
                            categories=[{'slug': 'compost'}, {'slug': 'compost-drop-off-park'}],
                            start_date=date + ' 10:00:00', end_date=date + ' 13:00:00',
                            url=f'https://www.lesecologycenter.org/calendar/{slug}/{date}/',
                            venue={'venue': 'Mathews-Palmer Park', 'geo_lat': '40.76', 'geo_lng': '-73.99'}),
                       lambda lng, lat: 'Manhattan')

    def test_organizer_can_hold_a_special_event_at_a_regular_drop_off(self):
        self.assertEqual(self.record('mathews-palmer-park', 'Mathews-Palmer Park')['siteSlug'], 'mathews-palmer-park')
        event = self.record('spring-food-scrap-collection', 'Spring food scrap collection')
        self.assertEqual(event['layer'], 'compost')
        self.assertNotIn('siteSlug', event)

    def test_new_venue_hours_go_to_map(self):
        self.assertEqual(self.record('new-park-hours', 'Mathews-Palmer Park')['siteSlug'], 'new-park-hours')


if __name__ == '__main__':
    unittest.main()
