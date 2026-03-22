import random
import re
import time
import hashlib
from typing import Dict, Iterable, List, Optional, Tuple

import requests


_SESSION = requests.Session()
_SESSION.headers.update(
    {
        "User-Agent": "AI-Travel-Planner/1.0 (final-year-project; contact: example@example.com)",
        "Accept": "application/json, application/sparql-results+json",
    }
)

_GEOCODE_CACHE: Dict[str, Tuple[Optional[float], Optional[float]]] = {}
_LAST_NOMINATIM_TS: float = 0.0


def _request_json(
    method: str,
    url: str,
    *,
    params: Optional[dict] = None,
    data: Optional[object] = None,
    timeout_s: int = 8,
    retries: int = 1,
    backoff_s: float = 0.8,
) -> Optional[dict]:
    last_exc: Optional[Exception] = None
    for attempt in range(retries + 1):
        try:
            resp = _SESSION.request(method, url, params=params, data=data, timeout=timeout_s)
            if resp.status_code == 200:
                return resp.json()
            if resp.status_code in (429, 503) and attempt < retries:
                time.sleep(backoff_s * (attempt + 1))
                continue
        except Exception as exc:
            last_exc = exc

        if attempt < retries:
            time.sleep(backoff_s * (attempt + 1))

    if last_exc is not None:
        return None
    return None


def get_city_coordinates(city: str) -> Tuple[Optional[float], Optional[float]]:
    global _LAST_NOMINATIM_TS

    city_key = (city or "").strip().lower()
    if city_key in _GEOCODE_CACHE:
        return _GEOCODE_CACHE[city_key]

    city_query = (city or "").split(",")[0].strip()
    if not city_query:
        _GEOCODE_CACHE[city_key] = (None, None)
        return None, None

    aliases = {
        "vizag": "Visakhapatnam",
        "pondicherry": "Puducherry",
        "benares": "Varanasi",
        "calcutta": "Kolkata",
        "bombay": "Mumbai",
        "madras": "Chennai",
        "bangalore": "Bengaluru",
    }
    city_query = aliases.get(city_query.casefold(), city_query)

    def _try_nominatim() -> Tuple[Optional[float], Optional[float]]:
        global _LAST_NOMINATIM_TS
        url = "https://nominatim.openstreetmap.org/search"
        params = {
            "q": city_query,
            "format": "jsonv2",
            "limit": 1,
            "addressdetails": 0,
        }

        now = time.time()
        wait_s = 1.0 - (now - _LAST_NOMINATIM_TS)
        if wait_s > 0:
            time.sleep(wait_s)

        try:
            resp = _SESSION.get(url, params=params, timeout=20)
        except Exception:
            return None, None
        finally:
            _LAST_NOMINATIM_TS = time.time()

        if resp.status_code != 200:
            return None, None

        try:
            payload = resp.json()
        except Exception:
            return None, None

        if not payload:
            return None, None

        try:
            lat = float(payload[0]["lat"])
            lon = float(payload[0]["lon"])
            return lat, lon
        except Exception:
            return None, None

    def _try_open_meteo() -> Tuple[Optional[float], Optional[float]]:
        url = "https://geocoding-api.open-meteo.com/v1/search"
        params = {
            "name": city_query,
            "count": 1,
            "language": "en",
            "format": "json",
        }
        data = _request_json("GET", url, params=params, timeout_s=15, retries=1, backoff_s=1.0)
        if not data:
            return None, None
        results = data.get("results") or []
        if not results:
            return None, None
        try:
            return float(results[0]["latitude"]), float(results[0]["longitude"])
        except Exception:
            return None, None

    lat, lon = _try_nominatim()

    if lat is None or lon is None:
        lat, lon = _try_open_meteo()

    _GEOCODE_CACHE[city_key] = (lat, lon)
    return lat, lon

# def get_places(lat, lon, city):

#     # ---------- TRY OPENSTREETMAP OVERPASS ----------
#     overpass_url = "https://overpass-api.de/api/interpreter"

#     query = f"""
#     [out:json];
#     (
#       node(around:15000,{lat},{lon})["tourism"="attraction"];
#       node(around:15000,{lat},{lon})["tourism"="museum"];
#       node(around:15000,{lat},{lon})["historic"];
#     );
#     out;
#     """

#     try:
#         response = requests.post(overpass_url, data=query, timeout=10)

#         if response.status_code == 200:
#             data = response.json()

#             places = []

#             for element in data["elements"]:
#                 if "tags" in element and "name" in element["tags"]:
#                     places.append(element["tags"]["name"])

#             places = list(set(places))

#             if len(places) > 5:
#                 return places[:20]

#     except:
#         pass


#     # ---------- FALLBACK: WIKIPEDIA ----------
#     wiki_url = "https://en.wikipedia.org/w/api.php"

#     params = {
#         "action": "query",
#         "list": "search",
#         "srsearch": f"tourist attractions in {city}",
#         "format": "json",
#         "srlimit": 20
#     }

#     try:
#         response = requests.get(wiki_url, params=params, timeout=10)

#         if response.status_code == 200:
#             data = response.json()

#             places = []

#             for item in data["query"]["search"]:
#                 places.append(item["title"])

#             places = list(set(places))

#             if places:
#                 return places[:20]

#     except:
#         pass


#     # ---------- LAST RESORT ----------
#     return [
#         f"{city} Museum",
#         f"{city} Cathedral",
#         f"{city} Central Park",
#         f"{city} Historic Center",
#         f"{city} Cultural Center"
#     ]
def _clean_attraction_name(name: str) -> Optional[str]:
    if not name:
        return None

    cleaned = re.sub(r"\s+", " ", name).strip()
    if not cleaned:
        return None

    lowered = cleaned.lower()
    if re.fullmatch(r"q\d+", lowered):
        return None
    if lowered.startswith("list of "):
        return None
    if lowered.startswith("category:"):
        return None
    if lowered.startswith("portal:"):
        return None

    if len(cleaned) < 3:
        return None

    return cleaned


def _dedupe_preserve_order(items: Iterable[str]) -> List[str]:
    seen = set()
    out: List[str] = []
    for it in items:
        key = it.casefold()
        if key in seen:
            continue
        seen.add(key)
        out.append(it)
    return out


def _wikipedia_geosearch(lat: float, lon: float, radius_m: int, limit: int) -> List[str]:
    url = "https://en.wikipedia.org/w/api.php"
    params = {
        "action": "query",
        "generator": "geosearch",
        "ggscoord": f"{lat}|{lon}",
        "ggsradius": radius_m,
        "ggslimit": limit,
        "prop": "pageterms",
        "wbptterms": "description",
        "format": "json",
        "origin": "*",
    }

    data = _request_json("GET", url, params=params, timeout_s=10, retries=1, backoff_s=1.2)
    if not data:
        return []

    pages = ((data.get("query") or {}).get("pages")) or {}

    include_keywords = (
        "museum",
        "gallery",
        "monument",
        "memorial",
        "cathedral",
        "basilica",
        "church",
        "temple",
        "mosque",
        "synagogue",
        "palace",
        "castle",
        "fort",
        "tower",
        "bridge",
        "park",
        "garden",
        "square",
        "market",
        "zoo",
        "aquarium",
        "stadium",
        "arena",
        "opera",
        "theatre",
        "beach",
        "harbour",
        "harbor",
        "old town",
        "historic",
        "cemetery",
    )
    exclude_keywords = (
        "siege",
        "battle",
        "war",
        "fire",
        "election",
        "treaty",
        "uprising",
        "revolution",
        "massacre",
        "riot",
        "diocese",
        "archdiocese",
        "province",
        "department",
        "commune",
        "arrondissement",
        "mayor",
        "people",
        "footballer",
        "politician",
        "album",
        "song",
        "film",
        "novel",
        "episode",
    )

    def _score(title: str, desc: str) -> int:
        t = (title or "").casefold()
        d = (desc or "").casefold()
        if any(x in t or x in d for x in exclude_keywords):
            return -10
        score = 0
        for k in include_keywords:
            if k in t:
                score += 3
            if k in d:
                score += 2
        if " in " in d or " at " in d:
            score += 1
        return score

    scored: List[Tuple[int, str]] = []
    for page in pages.values():
        title = (page.get("title") or "").strip()
        desc = ""
        terms = (page.get("terms") or {}).get("description") or []
        if terms:
            desc = str(terms[0])
        cleaned = _clean_attraction_name(title)
        if not cleaned:
            continue
        scored.append((_score(cleaned, desc), cleaned))

    scored.sort(key=lambda x: x[0], reverse=True)
    names = [name for s, name in scored if s >= 1]

    if len(names) < 10:
        relaxed = [name for s, name in scored if s >= 0]
        names = (names + relaxed)

    return _dedupe_preserve_order(names)


def _wikidata_search_city_qid(city: str) -> Optional[str]:
    city_query = (city or "").split(",")[0].strip()
    if not city_query:
        return None

    aliases = {
        "vizag": "Visakhapatnam",
        "pondicherry": "Puducherry",
        "benares": "Varanasi",
        "calcutta": "Kolkata",
        "bombay": "Mumbai",
        "madras": "Chennai",
        "bangalore": "Bengaluru",
    }
    city_query = aliases.get(city_query.casefold(), city_query)

    url = "https://www.wikidata.org/w/api.php"
    params = {
        "action": "wbsearchentities",
        "search": city_query,
        "language": "en",
        "format": "json",
        "limit": 5,
        "type": "item",
    }
    data = _request_json("GET", url, params=params, timeout_s=10, retries=1, backoff_s=1.2)
    if not data:
        return None

    results = data.get("search") or []
    if not results:
        return None

    preferred = []
    other = []
    for r in results:
        qid = (r.get("id") or "").strip()
        desc = (r.get("description") or "").casefold()
        label = (r.get("label") or "").strip()
        if not qid or not qid.startswith("Q"):
            continue
        if label.casefold() != city_query.casefold():
            other.append((qid, desc))
            continue
        if any(k in desc for k in ("city", "capital", "metropolis", "commune", "municipality", "town")):
            preferred.append((qid, desc))
        else:
            other.append((qid, desc))

    if preferred:
        return preferred[0][0]
    if other:
        return other[0][0]
    return None


def _wikidata_city_attractions(city_qid: str, limit: int) -> List[str]:
    url = "https://query.wikidata.org/sparql"
    query = f"""
    PREFIX wd: <http://www.wikidata.org/entity/>
    PREFIX wdt: <http://www.wikidata.org/prop/direct/>
    PREFIX wikibase: <http://wikiba.se/ontology#>
    PREFIX bd: <http://www.bigdata.com/rdf#>

    SELECT ?place ?placeLabel ?sitelinks WHERE {{
      ?place wdt:P131* wd:{city_qid} .
      OPTIONAL {{ ?place wikibase:sitelinks ?sitelinks . }}

      ?place wdt:P31/wdt:P279* ?type .
      VALUES ?type {{
        wd:Q570116
        wd:Q33506
        wd:Q4989906
        wd:Q16970
        wd:Q22698
        wd:Q24354
        wd:Q23413
        wd:Q174782
        wd:Q15243209
        wd:Q44494
        wd:Q16560
        wd:Q171385
        wd:Q12518
        wd:Q11315
        wd:Q23442
      }}

      FILTER NOT EXISTS {{ ?place wdt:P31 wd:Q4167410 }}
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language \"en\". }}
    }}
    ORDER BY DESC(COALESCE(?sitelinks, 0))
    LIMIT {limit}
    """

    data = _request_json(
        "GET",
        url,
        params={"format": "json", "query": query},
        timeout_s=6,
        retries=1,
        backoff_s=1.0,
    )
    if not data:
        return []

    bindings = (data.get("results") or {}).get("bindings") or []
    names: List[str] = []
    for row in bindings:
        label = ((row.get("placeLabel") or {}).get("value") or "").strip()
        cleaned = _clean_attraction_name(label)
        if cleaned:
            names.append(cleaned)
    return _dedupe_preserve_order(names)


def _wikidata_nearby_attractions(lat: float, lon: float, radius_km: int, limit: int) -> List[str]:
    url = "https://query.wikidata.org/sparql"

    query = f"""
    PREFIX wd: <http://www.wikidata.org/entity/>
    PREFIX wdt: <http://www.wikidata.org/prop/direct/>
    PREFIX wikibase: <http://wikiba.se/ontology#>
    PREFIX bd: <http://www.bigdata.com/rdf#>
    PREFIX geo: <http://www.opengis.net/ont/geosparql#>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>

    SELECT ?place ?placeLabel ?dist ?sitelinks WHERE {{
      SERVICE wikibase:around {{
        ?place wdt:P625 ?location .
        bd:serviceParam wikibase:center \"Point({lon} {lat})\"^^geo:wktLiteral .
        bd:serviceParam wikibase:radius \"{radius_km}\" .
        bd:serviceParam wikibase:distance ?dist .
      }}

      OPTIONAL {{ ?place wikibase:sitelinks ?sitelinks . }}
      FILTER(COALESCE(?sitelinks, 0) >= 5)

      ?place wdt:P31/wdt:P279* ?type .
      VALUES ?type {{
        wd:Q570116
        wd:Q33506
        wd:Q4989906
        wd:Q16970
        wd:Q22698
        wd:Q24354
        wd:Q23413
        wd:Q174782
        wd:Q15243209
        wd:Q44494
        wd:Q16560
        wd:Q171385
      }}

      FILTER NOT EXISTS {{ ?place wdt:P31 wd:Q4167410 }}
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language \"en\". }}
    }}
    ORDER BY DESC(?sitelinks) ASC(?dist)
    LIMIT {limit}
    """

    data = _request_json(
        "GET",
        url,
        params={"format": "json", "query": query},
        timeout_s=6,
        retries=1,
        backoff_s=1.0,
    )
    if not data:
        return []

    bindings = (data.get("results") or {}).get("bindings") or []
    names: List[str] = []
    for row in bindings:
        label = ((row.get("placeLabel") or {}).get("value") or "").strip()
        cleaned = _clean_attraction_name(label)
        if cleaned:
            names.append(cleaned)

    return _dedupe_preserve_order(names)


def get_places(lat: float, lon: float, city: str) -> List[str]:
    candidates: List[str] = []

    has_valid_coords = not (lat == 0.0 and lon == 0.0)

    if has_valid_coords:
        city_qid = _wikidata_search_city_qid(city)
        if city_qid:
            candidates.extend(_wikidata_city_attractions(city_qid, limit=80))
            candidates = _dedupe_preserve_order(candidates)

        for radius_km, limit in [(10, 40), (25, 60), (60, 80)]:
            candidates.extend(_wikidata_nearby_attractions(lat, lon, radius_km=radius_km, limit=limit))
            candidates = _dedupe_preserve_order(candidates)
            if len(candidates) >= 20:
                break

        if len(candidates) < 10:
            for radius_m, limit in [(5000, 30), (15000, 50), (30000, 80)]:
                candidates.extend(_wikipedia_geosearch(lat, lon, radius_m=radius_m, limit=limit))
                candidates = _dedupe_preserve_order(candidates)
                if len(candidates) >= 20:
                    break

    if len(candidates) < 10:
        city_query = (city or "").split(",")[0].strip()
        if city_query:
            url = "https://query.wikidata.org/sparql"
            query = f"""
            PREFIX wd: <http://www.wikidata.org/entity/>
            PREFIX wdt: <http://www.wikidata.org/prop/direct/>
            PREFIX wikibase: <http://wikiba.se/ontology#>
            PREFIX bd: <http://www.bigdata.com/rdf#>
            PREFIX geo: <http://www.opengis.net/ont/geosparql#>
            PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>

            SELECT ?place ?placeLabel WHERE {{
              ?place rdfs:label ?placeLabel.
              FILTER(LANG(?placeLabel) = 'en').
              FILTER(CONTAINS(LCASE(STR(?placeLabel)), LCASE(\"{city_query}\"))).
              ?place wdt:P31/wdt:P279* ?type .
              VALUES ?type {{
                wd:Q570116
                wd:Q33506
                wd:Q4989906
                wd:Q16970
                wd:Q22698
                wd:Q24354
                wd:Q23413
                wd:Q174782
                wd:Q15243209
              }}
            }}
            LIMIT 50
            """
            data = _request_json(
                "GET",
                url,
                params={"format": "json", "query": query},
                timeout_s=6,
                retries=0,
                backoff_s=1.0,
            )
            if data:
                bindings = (data.get("results") or {}).get("bindings") or []
                for row in bindings:
                    label = ((row.get("placeLabel") or {}).get("value") or "").strip()
                    cleaned = _clean_attraction_name(label)
                    if cleaned:
                        candidates.append(cleaned)
                candidates = _dedupe_preserve_order(candidates)

    if not candidates:
        city_base = (city or "").split(",")[0].strip() or "City"
        candidates = [
            f"{city_base} Old Town",
            f"{city_base} Cathedral",
            f"{city_base} Museum",
            f"{city_base} Central Park",
            f"{city_base} Riverfront",
            f"{city_base} Historic Fort",
            f"{city_base} Art Gallery",
            f"{city_base} Botanical Garden",
            f"{city_base} Main Market",
            f"{city_base} Cultural Center",
            f"{city_base} Viewpoint",
            f"{city_base} Science Museum",
        ]

    return candidates[:40]


def filter_by_style(places: List[str], style: str) -> List[str]:
    style_key = (style or "").strip().lower()
    if not style_key:
        return places

    style_keywords = {
        "cultural": ["museum", "cathedral", "temple", "historic", "palace", "church", "fort"],
        "adventure": ["park", "mountain", "beach", "trail", "hike", "peak", "forest", "waterfall"],
        "luxury": ["resort", "shopping", "plaza", "tower", "boutique", "mall", "spa"],
        "family": [
            "zoo",
            "park",
            "beach",
            "aquarium",
            "museum",
            "garden",
            "viewpoint",
            "lake",
            "waterfall",
        ],
        "budget": [
            "park",
            "beach",
            "market",
            "viewpoint",
            "temple",
            "museum",
            "garden",
            "trail",
            "historic",
        ],
    }

    keywords = style_keywords.get(style_key)
    if not keywords:
        return places

    filtered: List[str] = []
    for p in places:
        text = p.casefold()
        if any(k in text for k in keywords):
            filtered.append(p)

    return filtered or places


def _budget_bucket(budget: object, style: str) -> str:
    style_key = (style or "").strip().lower()
    if style_key == "budget":
        return "low"
    if style_key == "luxury":
        return "high"

    try:
        b = float(budget)  # type: ignore[arg-type]
    except Exception:
        return "mid"

    if b <= 30000:
        return "low"
    if b <= 100000:
        return "mid"
    return "high"


def score_places(places: List[str], style: str = "", budget: object = None) -> List[str]:
    def _stable_unit(key: str) -> float:
        h = hashlib.md5(key.encode("utf-8")).hexdigest()
        return int(h[:8], 16) / 0xFFFFFFFF

    style_key = (style or "").strip().lower()
    style_keywords = {
        "cultural": ["museum", "cathedral", "temple", "historic", "palace", "church", "fort"],
        "adventure": ["park", "mountain", "beach", "trail", "hike", "peak", "forest", "waterfall"],
        "luxury": ["resort", "shopping", "plaza", "tower", "boutique", "mall", "spa"],
        "family": [
            "zoo",
            "park",
            "beach",
            "aquarium",
            "museum",
            "garden",
            "viewpoint",
            "lake",
            "waterfall",
        ],
        "budget": [
            "park",
            "beach",
            "market",
            "viewpoint",
            "temple",
            "museum",
            "garden",
            "trail",
            "historic",
        ],
    }
    keywords = style_keywords.get(style_key, [])

    bucket = _budget_bucket(budget, style)
    expensive_keywords = [
        "resort",
        "spa",
        "fine dining",
        "private",
        "boutique",
        "yacht",
        "luxury",
    ]
    budget_friendly_keywords = [
        "park",
        "beach",
        "market",
        "temple",
        "museum",
        "garden",
        "viewpoint",
        "trail",
        "historic",
    ]

    scored: List[Tuple[float, str]] = []
    n = max(len(places), 1)
    for idx, place in enumerate(places):
        base_popularity = 1.0 - (idx / max(n - 1, 1)) * 0.5
        popularity = 0.5 + 0.5 * base_popularity

        text_cf = place.casefold()
        if keywords and any(k in text_cf for k in keywords):
            style_match = 0.9
        else:
            style_match = 0.7

        jitter = (_stable_unit(f"{place}|{style_key}|{bucket}") - 0.5) * 0.08
        style_match = style_match + jitter

        distance = 0.8

        has_expensive = any(k in text_cf for k in expensive_keywords)
        has_budget_friendly = any(k in text_cf for k in budget_friendly_keywords)

        if bucket == "low":
            if has_expensive:
                style_match *= 0.8
            if has_budget_friendly:
                style_match *= 1.05
        elif bucket == "high":
            if has_expensive:
                style_match *= 1.05
            if has_budget_friendly:
                style_match *= 0.98

        if style_match < 0.5:
            style_match = 0.5
        if style_match > 1.0:
            style_match = 1.0

        score = 0.4 * popularity + 0.4 * style_match + 0.2 * distance
        scored.append((score, place))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [p for _, p in scored]

def generate_itinerary(destination, days, budget, style):
    safe_days = int(days) if isinstance(days, int) or str(days).isdigit() else 1
    if safe_days <= 0:
        safe_days = 1

    lat, lon = get_city_coordinates(destination)

    if lat is None or lon is None:
        places = get_places(0.0, 0.0, destination)
    else:
        places = get_places(lat, lon, destination)

    places = [p for p in (_clean_attraction_name(x) for x in places) if p]
    places = _dedupe_preserve_order(places)
    if not places:
        places = get_places(0.0, 0.0, destination)

    per_day = 3
    filtered = filter_by_style(places, style)
    need = safe_days * per_day

    if len(filtered) < need:
        filtered = places

    # Get top places for Day 1 (must-visit)
    popular_ranked = score_places(places, style="", budget=None)
    must_visit_day1 = []
    seen_day1 = set()
    for p in popular_ranked:
        k = p.casefold()
        if k in seen_day1:
            continue
        seen_day1.add(k)
        must_visit_day1.append(p)
        if len(must_visit_day1) >= per_day:
            break

    # Get remaining places, ensuring variety
    ranked = score_places(filtered, style=style, budget=budget)

    # Collect ALL unique places (not just enough for remaining days)
    unique_ranked: List[str] = []
    seen = set(seen_day1)
    for p in ranked:
        key = p.casefold()
        if key in seen:
            continue
        seen.add(key)
        unique_ranked.append(p)

    # If we don't have enough unique places, try to get more from alternative sources
    total_unique_needed = safe_days * per_day
    if len(unique_ranked) + len(must_visit_day1) < total_unique_needed:
        # Try getting places from country-level search
        country_places = get_places(0.0, 0.0, destination)
        country_places = [p for p in (_clean_attraction_name(x) for x in country_places) if p]
        country_places = _dedupe_preserve_order(country_places)
        for p in country_places:
            key = p.casefold()
            if key not in seen:
                seen.add(key)
                unique_ranked.append(p)
        # Add generic places if still not enough
        if len(unique_ranked) + len(must_visit_day1) < total_unique_needed:
            city_base = (destination or "").split(",")[0].strip() or "City"
            generic = [
                f"{city_base} Historic District",
                f"{city_base} National Museum",
                f"{city_base} Art Gallery",
                f"{city_base} Central Market",
                f"{city_base} Riverfront Walk",
                f"{city_base} Botanical Gardens",
                f"{city_base} Opera House",
                f"{city_base} Cathedral",
                f"{city_base} Castle",
                f"{city_base} Ancient Ruins",
                f"{city_base} Scenic Viewpoint",
                f"{city_base} Local Market",
                f"{city_base} Heritage Site",
                f"{city_base} Cultural Center",
                f"{city_base} Old Town Square",
            ]
            for p in generic:
                key = p.casefold()
                if key not in seen:
                    seen.add(key)
                    unique_ranked.append(p)
                    if len(unique_ranked) + len(must_visit_day1) >= total_unique_needed:
                        break

    # Distribute places across days using round-robin for variety
    itinerary_days = []
    all_available = must_visit_day1 + unique_ranked

    for d in range(safe_days):
        if d == 0 and must_visit_day1:
            # Day 1 gets the must-visit places
            activities = must_visit_day1[:per_day]
        else:
            # Round-robin distribution: pick places at intervals for variety
            activities = []
            for i in range(per_day):
                idx = (d - 1) * per_day + i if d > 0 else i
                # Use modulo to cycle through all available unique places
                if idx < len(unique_ranked):
                    activities.append(unique_ranked[idx])
                else:
                    # If we run out, use round-robin from beginning (but offset by day)
                    cycle_idx = (idx % max(len(unique_ranked), 1))
                    if unique_ranked and unique_ranked[cycle_idx] not in activities:
                        activities.append(unique_ranked[cycle_idx])

        # Ensure we have exactly per_day activities, fill with fallbacks if needed
        if len(activities) < per_day:
            needed = per_day - len(activities)
            # Create more varied fallback options
            city_base = (destination or "").split(",")[0].strip() or destination or "City"
            fallbacks = [
                f"{city_base} Local Experience {i+1}" for i in range(needed * 2)
            ]
            fallback_idx = 0
            while len(activities) < per_day and fallback_idx < len(fallbacks):
                if fallbacks[fallback_idx] not in activities:
                    activities.append(fallbacks[fallback_idx])
                fallback_idx += 1

        itinerary_days.append(
            {
                "day": d + 1,
                "title": f"Day {d+1}: Exploring {destination}",
                "activities": activities[:per_day],
            }
        )

    style_str = (style or "").strip().lower() or "standard"
    return {
        "summary": f"This {safe_days}-day trip to {destination} focuses on {style_str} experiences and includes top attractions selected using a hybrid AI recommendation model.",
        "days": itinerary_days,
    }