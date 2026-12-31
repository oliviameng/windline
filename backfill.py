"""Bounded METAR history per station to avoid the multi-station result cap."""
from capture import AIRPORTS, capture
from time import sleep


def history():
    for station in AIRPORTS:
        yield 'history-'+station, f'https://aviationweather.gov/api/data/metar?ids={station}&format=json&hours=78'
        sleep(2)


if __name__ == '__main__':
    capture(history())
