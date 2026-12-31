"""Distances and arrival times, without a paid maps service."""
from math import asin, cos, radians, sin, sqrt

ROAD_FACTOR = 1.3  # roads are longer than a straight line
CITY_KMH = 20


def distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Straight-line distance."""
    a = sin(radians(lat2 - lat1) / 2) ** 2
    a += cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lng2 - lng1) / 2) ** 2
    return 12742 * asin(sqrt(min(1, a)))


def eta_minutes(km: float) -> int:
    """A rough estimate: it doesn't know about traffic."""
    return max(1, round(km * ROAD_FACTOR / CITY_KMH * 60))
