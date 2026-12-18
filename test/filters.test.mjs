import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { FEATURED_ROTATE_MS, describeFilters, documentTitle, featuredAutoRotate, featuredIndex, filtersAreActive, filtersFromParams, mapListCard, markerPopup, matches, monogram, normalizePriceList, spreadOverlaps, stepFeatured, viewHref } from "../site.js";

const restaurants = JSON.parse(readFileSync(new URL("../data/restaurants.json", import.meta.url), "utf8"));

const blank = { meal: "", area: "", cuisine: "", q: "", outdoor: "", kids: "", music: "", reservations: "", groups: "", happyfood: "", happydrinks: "", laurensFavorite: "", price: "", waterfront: "", bar: "", happyhour: "" };

test("empty filters keep the full directory", () => {
  assert.equal(restaurants.filter((item) => matches(item, blank)).length, restaurants.length);
  assert.equal(restaurants.length, 156);
});

test("list and map links keep the active filters", () => {
  assert.equal(viewHref("/restaurants/", blank), "/restaurants/");
  assert.equal(viewHref("/map/", blank), "/map/");
  const filters = { ...blank, meal: "Dinner", area: "seaside", outdoor: "yes" };
  assert.equal(viewHref("/map/", filters), "/map/?meal=Dinner&area=seaside&outdoor=yes");
  assert.equal(viewHref("/restaurants/", filters), "/restaurants/?meal=Dinner&area=seaside&outdoor=yes");
});

test("homepage meal and town query strings filter the directory", () => {
  const dinner = filtersFromParams(new URLSearchParams("meal=Dinner"));
  const dinnerRows = restaurants.filter((item) => matches(item, { ...blank, ...dinner }));
  assert.ok(dinnerRows.length > 0);
  assert.ok(dinnerRows.every((item) => item.meals.includes("Dinner")));
  assert.ok(dinnerRows.length < restaurants.length);

  const seaside = filtersFromParams(new URLSearchParams("area=seaside"));
  const seasideRows = restaurants.filter((item) => matches(item, { ...blank, ...seaside }));
  assert.ok(seasideRows.length > 0);
  assert.ok(seasideRows.every((item) => item.areaSlug === "seaside"));

  const both = filtersFromParams(new URLSearchParams("meal=Dinner&area=seaside"));
  const bothRows = restaurants.filter((item) => matches(item, { ...blank, ...both }));
  assert.ok(bothRows.length > 0);
  assert.ok(bothRows.every((item) => item.areaSlug === "seaside" && item.meals.includes("Dinner")));
  assert.ok(bothRows.length < seasideRows.length || bothRows.length < dinnerRows.length);
});

test("cuisine and search are case insensitive and exact for cuisine", () => {
  const oyster = restaurants.filter((item) => matches(item, { ...blank, q: "OYSTER" }));
  assert.ok(oyster.length > 0);
  const italian = restaurants.filter((item) => matches(item, { ...blank, cuisine: "italian" }));
  assert.ok(italian.length > 0);
  assert.ok(italian.every((item) => item.cuisines.some((cuisine) => cuisine.toLowerCase() === "italian")));
  const miss = restaurants.filter((item) => matches(item, { ...blank, cuisine: "not-a-cuisine" }));
  assert.equal(miss.length, 0);
});

test("amenity filters require a yes flag", () => {
  const outdoor = restaurants.filter((item) => matches(item, { ...blank, outdoor: "yes" }));
  assert.ok(outdoor.length > 0);
  assert.ok(outdoor.every((item) => item.outdoor));
  assert.ok(outdoor.length < restaurants.length);

  const groups = restaurants.filter((item) => matches(item, { ...blank, groups: "yes" }));
  assert.ok(groups.length > 0);
  assert.ok(groups.every((item) => item.groups === true));
  assert.ok(groups.some((item) => item.slug === "fish-out-of-water-watercolor"));

  const reservations = restaurants.filter((item) => matches(item, { ...blank, reservations: "yes" }));
  assert.ok(reservations.every((item) => item.reservations === true));
  assert.ok(reservations.some((item) => item.slug === "cafe-thirty-a-seagrove-beach"));
  assert.ok(!reservations.some((item) => item.slug === "the-daytrader-tiki-bar-and-restaurant-seaside"));
  assert.ok(!reservations.some((item) => item.slug === "fish-out-of-water-watercolor"));

  const happyFood = restaurants.filter((item) => matches(item, { ...blank, happyfood: "yes" }));
  const happyDrinks = restaurants.filter((item) => matches(item, { ...blank, happydrinks: "yes" }));
  const music = restaurants.filter((item) => matches(item, { ...blank, music: "yes" }));
  assert.ok(happyFood.length > 0 && happyFood.every((item) => item.happyFood === true));
  assert.ok(happyDrinks.length > 0 && happyDrinks.every((item) => item.happyDrinks === true));
  assert.ok(music.length > 0 && music.every((item) => item.music === true));
  assert.ok(music.some((item) => item.slug === "fish-out-of-water-watercolor"));
  assert.equal(describeFilters({ ...blank, groups: "yes", reservations: "yes" }, {}), "Takes reservations · Good for groups 12+");
});

test("price, waterfront, bar, and happy hour query params filter the directory", () => {
  const priced = restaurants.filter((item) => matches(item, { ...blank, price: "$$$" }));
  assert.ok(priced.length > 0);
  assert.ok(priced.every((item) => item.price === "$$$"));
  assert.ok(priced.length < restaurants.length);

  const waterfront = restaurants.filter((item) => matches(item, { ...blank, waterfront: "yes" }));
  const bar = restaurants.filter((item) => matches(item, { ...blank, bar: "yes" }));
  assert.equal(waterfront.length, 12);
  assert.equal(bar.length, 28);
  assert.ok(waterfront.every((item) => item.waterfront === true));
  assert.ok(bar.every((item) => item.bar === true));
  assert.ok(waterfront.some((item) => item.slug === "the-red-bar-grayton-beach"));
  assert.equal(waterfront.some((item) => item.slug === "louis-louis"), false);
  assert.ok(bar.some((item) => item.slug === "redds-pub"));
  assert.ok(bar.some((item) => item.slug === "crabby-steves-seacrest"));
  assert.ok(!bar.some((item) => item.slug === "fish-out-of-water-watercolor"));

  const happy = restaurants.filter((item) => matches(item, { ...blank, happyhour: "yes" }));
  assert.ok(happy.length > 0);
  assert.ok(happy.every((item) => item.happyFood || item.happyDrinks));
  assert.ok(happy.some((item) => item.happyFood && !item.happyDrinks));
  assert.ok(happy.some((item) => item.happyDrinks && !item.happyFood));
  const neither = restaurants.filter((item) => !item.happyFood && !item.happyDrinks);
  assert.ok(neither.length > 0);
  assert.equal(matches(neither[0], { ...blank, happyhour: "yes" }), false);
  assert.equal(describeFilters({ ...blank, happyhour: "yes", waterfront: "yes", bar: "yes", price: "$$" }, {}), "$$ · Waterfront · Bar Scene · Happy hour");
});

test("price filter matches any selected level and ignores an empty selection", () => {
  const single = filtersFromParams(new URLSearchParams("price=$$"));
  assert.equal(single.price, "$$");
  const doubles = restaurants.filter((item) => item.price === "$$");
  assert.ok(doubles.length > 0);
  assert.equal(restaurants.filter((item) => matches(item, { ...blank, ...single })).length, doubles.length);

  const combined = filtersFromParams(new URLSearchParams("price=$,$$"));
  assert.equal(combined.price, "$,$$");
  const either = restaurants.filter((item) => item.price === "$" || item.price === "$$");
  const shown = restaurants.filter((item) => matches(item, { ...blank, ...combined }));
  assert.equal(shown.length, either.length);
  assert.ok(shown.every((item) => item.price === "$" || item.price === "$$"));
  assert.ok(shown.length < restaurants.length);

  const repeated = filtersFromParams(new URLSearchParams("price=$&price=$$$"));
  assert.equal(repeated.price, "$,$$$");
  const repeatedRows = restaurants.filter((item) => matches(item, { ...blank, ...repeated }));
  assert.ok(repeatedRows.length > 0);
  assert.ok(repeatedRows.every((item) => item.price === "$" || item.price === "$$$"));

  assert.equal(normalizePriceList(["$$$", "$", "$"]), "$,$$$");
  assert.equal(filtersFromParams(new URLSearchParams("price=")).price, "");
  assert.equal(restaurants.filter((item) => matches(item, blank)).length, restaurants.length);

  const withTown = filtersFromParams(new URLSearchParams("price=$,$$&area=seaside&meal=Dinner"));
  const townRows = restaurants.filter((item) => matches(item, { ...blank, ...withTown }));
  assert.ok(townRows.length > 0);
  assert.ok(townRows.every((item) => item.areaSlug === "seaside" && item.meals.includes("Dinner") && (item.price === "$" || item.price === "$$")));
  assert.ok(townRows.length < shown.length);

  assert.equal(describeFilters({ ...blank, price: "$,$$" }, {}), "$, $$");
  assert.equal(describeFilters({ ...blank, price: "$$" }, { seaside: "Seaside" }), "$$");
  assert.equal(
    viewHref("/restaurants/", { ...blank, meal: "Dinner", price: "$,$$" }),
    "/restaurants/?meal=Dinner&price=%24%2C%24%24",
  );
  assert.equal(viewHref("/map/", { ...blank, price: "$$" }), "/map/?price=%24%24");
});

test("Lauren’s Favorites keeps only the six tagged restaurants", () => {
  const expected = [
    "fish-out-of-water-watercolor",
    "mimmos-30a-blue-mountain-beach",
    "old-florida-fish-house-seagrove-beach",
    "pescado-seafood-grill-and-rooftop-bar-rosemary-beach",
    "raw-and-juicy-alys-beach",
    "surfing-deer-seagrove-beach",
  ];
  const filters = filtersFromParams(new URLSearchParams("laurensFavorite=yes"));
  const rows = restaurants.filter((item) => matches(item, { ...blank, ...filters }));
  assert.deepEqual(rows.map((item) => item.slug).sort(), expected);
  assert.ok(rows.every((item) => item.laurensFavorite));
  assert.deepEqual(
    restaurants.filter((item) => item.laurensFavorite).map((item) => item.slug).sort(),
    expected
  );
  assert.equal(describeFilters({ ...blank, laurensFavorite: "yes" }, {}), "Lauren’s Favorites");

  const withTown = restaurants.filter((item) =>
    matches(item, { ...blank, ...filters, area: "watercolor" })
  );
  assert.deepEqual(withTown.map((item) => item.slug), ["fish-out-of-water-watercolor"]);
});

test("every restaurant with coordinates gets its own map pin", () => {
  assert.equal(restaurants.every((item) => typeof item.lat === "number" && typeof item.lng === "number"), true);
  assert.equal(restaurants.every((item) => item.address), true);
  const placed = spreadOverlaps(restaurants);
  assert.equal(placed.length, restaurants.length);
  assert.equal(new Set(placed.map((item) => item.slug)).size, restaurants.length);
});

test("map popups show the name, address, and profile", () => {
  const stinkys = restaurants.find((item) => item.slug === "stinkys-fish-camp-dune-allen-beach");
  const html = markerPopup(stinkys);
  assert.match(html, /Stinky/);
  assert.match(html, /5960 W County Hwy 30A/);
  assert.match(html, /href="\/restaurants\/stinkys-fish-camp-dune-allen-beach\/"/);
  assert.match(html, /class="popup-photo"/);
  assert.match(html, /\/images\/restaurants\/stinkys-fish-camp-dune-allen-beach\/01\.jpg/);

  const oku = restaurants.find((item) => item.slug === "o-ku-alys-beach");
  const okuHtml = markerPopup(oku);
  assert.match(okuHtml, /O-Ku/);
  assert.match(okuHtml, /class="popup-photo"/);
  assert.match(okuHtml, /\/images\/restaurants\/o-ku-alys-beach\/01\.jpg/);

  const steam = restaurants.find((item) => item.slug === "steamboat-grill-30a-seagrove-beach");
  const steamHtml = markerPopup(steam);
  assert.match(steamHtml, /Steamboat/);
  assert.match(steamHtml, /class="popup-address"/);
  assert.match(steamHtml, /class="popup-photo"/);
  assert.match(steamHtml, /\/images\/restaurants\/steamboat-grill-30a-seagrove-beach\/01\.jpg/);
  assert.match(steamHtml, /href="\/restaurants\/steamboat-grill-30a-seagrove-beach\/"/);

  const plain = restaurants.find((item) => item.slug === "nigels-bananas-seaside");
  const plainHtml = markerPopup(plain);
  assert.match(plainHtml, /Nigel/);
  assert.match(plainHtml, /class="popup-address"/);
  assert.doesNotMatch(plainHtml, /popup-photo/);
  assert.match(html, />View restaurant</);
  assert.doesNotMatch(html, /View profile|https?:\/\//);
});

test("map list cards stay compact", () => {
  assert.equal(monogram("The Red Bar"), "RB");
  assert.equal(monogram("O-Ku"), "OK");
  assert.equal(monogram("Bud & Alley’s"), "BA");
  const stinkys = restaurants.find((item) => item.slug === "stinkys-fish-camp-dune-allen-beach");
  const photo = mapListCard(stinkys);
  assert.match(photo, /class="map-thumb"/);
  assert.match(photo, /stinkys-fish-camp-dune-allen-beach\/01\.jpg/);
  assert.match(photo, /<strong>Stinky’s Fish Camp<\/strong>/);
  assert.match(photo, /class="map-meta">Dune Allen Beach · \$\$/);
  assert.match(photo, /class="map-address">5960 W County Hwy 30A/);
  assert.match(photo, /class="map-hit-link"/);
  assert.match(photo, /class="save-slot"/);
  assert.match(photo, /data-slug="stinkys-fish-camp-dune-allen-beach"/);
  assert.match(photo, /data-name="Stinky’s Fish Camp"/);
  assert.match(photo, /data-area="Dune Allen Beach"/);
  assert.ok(photo.indexOf("</a>") < photo.indexOf('class="save-slot"'));
  assert.doesNotMatch(photo, /<button/);
  const okuCard = mapListCard(restaurants.find((item) => item.slug === "o-ku-alys-beach"));
  assert.match(okuCard, /o-ku-alys-beach\/01\.jpg/);
  assert.doesNotMatch(okuCard, /class="map-thumb ph"/);
  const steamCard = mapListCard(restaurants.find((item) => item.slug === "steamboat-grill-30a-seagrove-beach"));
  assert.match(steamCard, /steamboat-grill-30a-seagrove-beach\/01\.jpg/);
  assert.doesNotMatch(steamCard, /class="map-thumb ph"/);
  const plain = restaurants.find((item) => item.slug === "nigels-bananas-seaside");
  const mark = mapListCard(plain);
  assert.match(mark, /class="map-thumb ph"/);
  assert.match(mark, /aria-hidden="true">NB</);
  assert.match(mark, /Seaside · /);
  assert.doesNotMatch(mark, /<img/);
});

test("stacked pins at the same coordinate are pulled apart", () => {
  const placed = spreadOverlaps([
    { slug: "a", lat: 30.35, lng: -86.25 },
    { slug: "b", lat: 30.35, lng: -86.25 },
  ]);
  assert.equal(placed.length, 2);
  assert.notEqual(placed[0].pinLat, placed[1].pinLat);
});

test("featured cover rotates once per UTC day", () => {
  assert.equal(featuredIndex(4, 0), 0);
  assert.equal(featuredIndex(4, 86400000), 1);
  assert.equal(featuredIndex(4, 86400000 * 5 + 3600000), 1);
  assert.equal(featuredIndex(4, Date.UTC(2026, 8, 29, 0, 30)), featuredIndex(4, Date.UTC(2026, 8, 29, 23, 30)));
  assert.notEqual(featuredIndex(4, Date.UTC(2026, 8, 29)), featuredIndex(4, Date.UTC(2026, 8, 30)));
  assert.equal(featuredIndex(1, 86400000 * 9), 0);
  assert.equal(featuredIndex(0, 86400000), 0);
});

test("featured arrows cycle every listing and wrap", () => {
  assert.equal(stepFeatured(0, 1, 4), 1);
  assert.equal(stepFeatured(3, 1, 4), 0);
  assert.equal(stepFeatured(0, -1, 4), 3);
  assert.equal(stepFeatured(2, -1, 4), 1);
  assert.equal(stepFeatured(featuredIndex(4, Date.UTC(2026, 8, 29)), 1, 4), stepFeatured(featuredIndex(4, Date.UTC(2026, 8, 29, 18)), 1, 4));
  assert.equal(stepFeatured(1, 0, 4), 1);
  assert.equal(stepFeatured(0, 1, 0), 0);
});

test("featured cover auto-rotates unless motion is reduced or the section is held", () => {
  assert.equal(FEATURED_ROTATE_MS, 8000);
  assert.equal(featuredAutoRotate(3), true);
  assert.equal(featuredAutoRotate(3, false, false), true);
  assert.equal(featuredAutoRotate(3, true), false);
  assert.equal(featuredAutoRotate(3, false, true), false);
  assert.equal(featuredAutoRotate(3, true, true), false);
  assert.equal(featuredAutoRotate(1), false);
  assert.equal(featuredAutoRotate(0), false);
  const start = featuredIndex(4, Date.UTC(2026, 8, 29));
  assert.equal(stepFeatured(start, 1, 4), (start + 1) % 4);
});

test("filter label names the town", () => {
  const label = describeFilters(
    { ...blank, meal: "Breakfast", area: "inlet-beach" },
    { "inlet-beach": "Inlet Beach" }
  );
  assert.equal(label, "Breakfast in Inlet Beach");
  assert.equal(describeFilters(blank, {}), "Restaurants on 30A");
  assert.equal(describeFilters(blank, {}, "Along the coast"), "Along the coast");
  assert.equal(filtersAreActive(blank), false);
  assert.equal(filtersAreActive({ ...blank, area: "seaside" }), true);
  const base = "Restaurants on Scenic Highway 30A | Eating on 30A";
  assert.equal(documentTitle(base, blank, "Restaurants on 30A | Eating on 30A"), base);
  assert.equal(
    documentTitle(base, { ...blank, meal: "Dinner" }, "Dinner | Eating on 30A"),
    "Dinner | Eating on 30A",
  );
});

test("public json does not carry place ids or owner ids", () => {
  const raw = readFileSync(new URL("../data/restaurants.json", import.meta.url), "utf8");
  assert.equal(raw.includes("googlePlaceId"), false);
  assert.equal(raw.includes("ChIJ"), false);
});
