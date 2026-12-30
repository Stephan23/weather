const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
    .map(match => match[1])
    .find(source => source.trim());

class FakeElement {
    constructor() {
        this.children = [];
        this.style = {};
        this.textContent = "";
        this.innerHTML = "";
    }

    appendChild(child) {
        child.parent = this;
        this.children.push(child);
        return child;
    }

    querySelector(selector) {
        for (const child of this.children) {
            if (child.className === selector.slice(1)) {
                return child;
            }
            const nested = child.querySelector(selector);
            if (nested) {
                return nested;
            }
        }
        return null;
    }

    remove() {
        if (this.parent) {
            this.parent.children = this.parent.children.filter(child => child !== this);
        }
    }
}

class FakeDay extends FakeElement {
    constructor(date) {
        super();
        this.dataset = { date };
    }
}

class FakeForecast extends FakeElement {
    set innerHTML(markup) {
        this.markup = markup;
        this.days = [...markup.matchAll(/<div class="day" data-date="([^"]+)">/g)]
            .map(match => new FakeDay(match[1]));
    }

    get innerHTML() {
        return this.markup || "";
    }
}

const weatherData = {
    current: {
        time: "2026-12-30T12:00",
        is_day: 1,
        weather_code: 0,
        temperature_2m: 5,
        relative_humidity_2m: 70,
        wind_speed_10m: 5,
        rain: 0
    },
    hourly: {
        is_day: [1],
        weather_code: [0],
        time: ["2026-12-30T12:00"],
        temperature_2m: [5],
        wind_speed_10m: [5],
        precipitation_probability: [0],
        rain: [0]
    },
    daily: {
        time: ["2026-12-30"],
        weather_code: [0],
        temperature_2m_max: [7],
        temperature_2m_min: [2],
        wind_speed_10m_max: [10],
        precipitation_probability_max: [0],
        rain_sum: [0],
        sunrise: ["2026-12-30T08:12"],
        sunset: ["2026-12-30T16:30"],
        sunshine_duration: [19800],
        moonrise: ["2026-12-30T13:15"],
        moonset: ["2026-12-31T02:05"],
        moon_phase: [0.5]
    }
};

function createPage(calendarResponse, weather = weatherData, search = "?dt=1&dt_count=1") {
    const calls = [];
    const errors = [];
    const forecast = new FakeForecast();
    const body = { dataset: {} };
    const elements = {
        city: new FakeElement(),
        date: new FakeElement(),
        clock: new FakeElement(),
        icon: new FakeElement(),
        stat: new FakeElement(),
        temp: new FakeElement(),
        hum: new FakeElement(),
        wind: new FakeElement(),
        rain: new FakeElement(),
        "sunrise-time": new FakeElement(),
        "sunset-time": new FakeElement(),
        "sunshine-duration": new FakeElement(),
        "moonrise-time": new FakeElement(),
        "moonset-time": new FakeElement(),
        "moon-phase": new FakeElement(),
        "moon-icon": new FakeElement(),
        hourly: new FakeElement(),
        fc: forecast
    };

    const fetch = async url => {
        const requestUrl = String(url);
        calls.push(requestUrl);
        if (requestUrl === "calendar.php") {
            if (typeof calendarResponse === "function") {
                return calendarResponse();
            }
            return calendarResponse;
        }
        if (requestUrl.includes("proxy_dates.php")) {
            return { json: async () => ({ data: [] }) };
        }
        if (requestUrl.includes("open-meteo.com")) {
            return { json: async () => weather };
        }
        throw new Error("Unexpected request: " + requestUrl);
    };

    const context = {
        URLSearchParams,
        console: {
            error: (...args) => errors.push(args),
            log: () => {}
        },
        document: {
            body,
            getElementById: id => elements[id],
            querySelectorAll: selector => selector === "#fc .day" ? forecast.days : [],
            createElement: () => new FakeElement()
        },
        fetch,
        location: { search, reload: () => {} },
        setInterval: () => 0,
        setTimeout: () => 0,
        window: { SMART_MIRROR_CONFIG: {} },
        cityEl: elements.city,
        date_: elements.date,
        clock: elements.clock,
        icon: elements.icon,
        stat_: elements.stat,
        temp: elements.temp,
        hum: elements.hum,
        wind: elements.wind,
        rain: elements.rain,
        hourly: elements.hourly,
        fc: forecast
    };

    const testScript = script
        .replace(/^\s*refresh\(\);\s*$/m, "")
        .replace(/^\s*loadCalendarDisplay\(\);\s*$/m, "");
    vm.runInNewContext(testScript, context, { filename: "index.html" });
    return { context, calls, errors, forecast };
}

function jsonResponse(body, { ok = true, status = 200 } = {}) {
    return { ok, status, json: async () => body };
}

const event = {
    start: "2026-12-30 10:00:00",
    timestamp: 1798624800,
    title: "Meeting",
    calendar: "home",
    allDay: false
};

test("split defaults to horizontal and accepts only the vertical value", async t => {
    await t.test("default", () => {
        const page = createPage(null, weatherData, "");
        assert.equal(page.context.document.body.dataset.split, "horizontal");
    });

    await t.test("explicit horizontal", () => {
        const page = createPage(null, weatherData, "?split=horizontal");
        assert.equal(page.context.document.body.dataset.split, "horizontal");
    });

    await t.test("vertical", () => {
        const page = createPage(null, weatherData, "?split=vertical");
        assert.equal(page.context.document.body.dataset.split, "vertical");
    });

    await t.test("unknown values fall back to horizontal", () => {
        const page = createPage(null, weatherData, "?split=diagonal");
        assert.equal(page.context.document.body.dataset.split, "horizontal");
    });
});

test("current weather metrics use one accessible card beside the icon and temperature", async () => {
    const heroStart = html.indexOf('<div class=hero>');
    const cardsStart = html.indexOf('<div class="today-cards"');
    const hourlyStart = html.indexOf('id="hourly"', cardsStart);
    assert.ok(heroStart >= 0 && cardsStart > heroStart && hourlyStart > cardsStart, "weather cards should follow the current weather and precede the hourly forecast");

    const hero = html.slice(heroStart, cardsStart);
    assert.ok(hero.includes('id=icon'), "weather icon remains a separate hero item");
    assert.ok(hero.includes('id=temp') && hero.includes('id=stat_'), "temperature and weather text remain separate from the cards");
    const cards = html.slice(cardsStart, hourlyStart);
    assert.match(cards, /class="today-cards" role="group" aria-label="Wetter-, Sonnen- und Monddaten des heutigen Tages"/);
    assert.match(cards, /class="info" role="group" aria-label="Aktuelle Wetterwerte"/);
    assert.deepEqual([...cards.matchAll(/class=box role="group" aria-label="([^"]+)"/g)].map(match => match[1]), [
        "Luftfeuchtigkeit",
        "Windgeschwindigkeit",
        "Regenwahrscheinlichkeit und Niederschlagsmenge"
    ]);
    assert.deepEqual([...cards.matchAll(/id=(hum|wind|rain)\b/g)].map(match => match[1]), ["hum", "wind", "rain"]);
    assert.deepEqual([...cards.matchAll(/class="astro-box (sun-card|moon-card)"/g)].map(match => match[1]), ["sun-card", "moon-card"]);

    const page = createPage(null);
    await page.context.loadWether();
    assert.equal(page.context.document.getElementById("hum").innerHTML, "70 %");
    assert.equal(page.context.document.getElementById("wind").innerHTML, "5 km/h");
    assert.equal(page.context.document.getElementById("rain").textContent, "0 % · 0,0 mm");
});

test("three current-day cards share one equal-width row without internal separators", () => {
    assert.match(html, /<div class="weather-column">[\s\S]*?<div id="hourly" class="hourly"><\/div>\s*<\/div>\s*<div class="forecast-column">/,
        "hourly forecast should remain in the weather column and daily forecast in its sibling column");
    const weatherColumn = html.match(/<div class="weather-column">([\s\S]*?)<div class="forecast-column">/);
    assert.ok(weatherColumn, "weather and forecast columns should be present");

    const heroIndex = weatherColumn[1].indexOf("class=hero");
    const cardsIndex = weatherColumn[1].indexOf('class="today-cards"');
    const hourlyIndex = weatherColumn[1].indexOf('id="hourly"');
    assert.ok(heroIndex >= 0 && cardsIndex > heroIndex, "current-day cards should follow current weather in the weather column");
    assert.ok(hourlyIndex > cardsIndex, "current-day cards should come before the hourly forecast");

    const cards = weatherColumn[1].slice(cardsIndex, hourlyIndex);
    assert.doesNotMatch(cards, /class="astro-label"/, "sun and moon cards should have no visible headings");
    assert.match(cards, /class="astro-box sun-card" role="group" aria-label="Sonnenwerte"/);
    assert.match(cards, /class="astro-box moon-card" role="group" aria-label="Mondwerte"/);
    for (const label of ["Sonnenaufgang", "Sonnenuntergang", "Sonnenstunden", "Mondaufgang", "Monduntergang", "Mondphase"]) {
        assert.ok(cards.includes(`role="group" aria-label="${label}"`), `${label} remains accessible`);
    }

    assert.match(html, /\.today-cards\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/);
    assert.match(html, /\.today-cards\s*\{[^}]*align-items:\s*stretch;/);
    assert.doesNotMatch(html, /\.box\s*\+\s*\.box\s*\{[^}]*border-top/);
    assert.match(html, /body\[data-split="vertical"\] \.weather-column\s*\{[^}]*grid-column:\s*1;\s*grid-row:\s*1;/);
    assert.match(html, /body\[data-split="vertical"\] \.forecast-column\s*\{[^}]*grid-column:\s*2;\s*grid-row:\s*1;/);
    assert.match(html, /@media \(max-width: 900px\)\s*\{\s*\.content\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\);/);
    assert.match(html, /\.hero\s*\{[^}]*grid-row:\s*1;/);
    assert.match(html, /\.hourly\s*\{[^}]*grid-row:\s*2;/);
    assert.match(html, /\.forecast\s*\{[^}]*grid-row:\s*3;/);
});

test("current-day cards center left-aligned content with consistent icon and text sizes", () => {
    assert.match(html, /\.info\s*\{[^}]*justify-content:\s*center;[^}]*align-items:\s*center;/);
    assert.match(html, /\.astro-box\s*\{[^}]*align-items:\s*center;[^}]*justify-content:\s*center;/);
    assert.match(html, /<div class="info" role="group" aria-label="Aktuelle Wetterwerte">\s*<div class="weather-details">[\s\S]*?id=hum[\s\S]*?id=wind[\s\S]*?id=rain[\s\S]*?<\/div>\s*<\/div>/);
    assert.match(html, /\.weather-details,\s*\.sun-details,\s*\.moon-details\s*\{[^}]*width:\s*max-content;[^}]*max-width:\s*100%;/);
    assert.match(html, /\.today-cards\s*\{[^}]*align-self:\s*stretch;/);
    assert.match(html, /\.box\s*\{[^}]*justify-content:\s*flex-start;[^}]*max-width:\s*100%;[^}]*text-align:\s*left;/);
    assert.match(html, /\.box > div,\s*\.astro-value\s*\{[^}]*font-size:\s*18px;[^}]*font-weight:\s*600;/);
    assert.match(html, /\.box img,\s*\.sun-detail img,\s*\.moon-detail img\s*\{[^}]*width:\s*24px;[^}]*height:\s*24px;[^}]*flex:\s*0 0 24px;/);
    assert.match(html, /\.box img, \.sun-detail img, \.moon-detail img \{ width: 20px; height: 20px; flex-basis: 20px; \}/);
    assert.match(html, /\.box > div, \.astro-value \{ font-size: 16px; \}/);
});

test("current-day rows share weather-card spacing at desktop and mobile sizes", () => {
    assert.match(html, /\.weather-details,\s*\.sun-details,\s*\.moon-details\s*\{[^}]*gap:\s*6px;/);
    assert.match(html, /\.box,\s*\.sun-detail,\s*\.moon-detail\s*\{[^}]*gap:\s*8px;[^}]*padding:\s*4px 0;/);
    assert.match(html, /@media \(max-width: 700px\)\s*\{[\s\S]*?\.box,\s*\.sun-detail,\s*\.moon-detail\s*\{[^}]*gap:\s*4px;[^}]*padding:\s*7px 0;/);
});

test("astro pictograms compensate for SVG whitespace while keeping shared icon frames", () => {
    assert.match(html, /\.sun-detail img:not\(\.sunshine-icon\),\s*\.moon-detail img:not\(#moon-icon\)\s*\{[^}]*transform:\s*scale\(1\.2\);/);
    assert.match(html, /\.moon-detail img#moon-icon\s*\{[^}]*transform:\s*scale\(1\.5\);/);
    assert.match(html, /\.box img,\s*\.sun-detail img,\s*\.moon-detail img\s*\{[^}]*width:\s*24px;[^}]*height:\s*24px;[^}]*flex:\s*0 0 24px;/);
    assert.match(html, /\.box img, \.sun-detail img, \.moon-detail img \{ width: 20px; height: 20px; flex-basis: 20px; \}/);
});

test("sun and moon details use today's weather data", async () => {
    const page = createPage(null);
    await page.context.loadWether();

    assert.equal(page.context.document.getElementById("sunrise-time").textContent, "08:12");
    assert.equal(page.context.document.getElementById("sunset-time").textContent, "16:30");
    assert.equal(page.context.document.getElementById("sunshine-duration").textContent, "5 Std. 30 Min.");
    assert.equal(page.context.document.getElementById("moonrise-time").textContent, "13:15");
    assert.equal(page.context.document.getElementById("moonset-time").textContent, "02:05");
    assert.equal(page.context.document.getElementById("moon-phase").textContent, "Vollmond");
    assert.equal(page.context.document.getElementById("moon-icon").src, "svg/moon-full.svg");

    const weatherUrl = page.calls.find(url => url.includes("open-meteo.com"));
    const dailyFields = new URL(weatherUrl).searchParams.get("daily").split(",");
    for (const field of ["sunrise", "sunset", "sunshine_duration", "moonrise", "moonset", "moon_phase"]) {
        assert.ok(dailyFields.includes(field), `${field} is requested`);
    }
});

test("sun and moon details select the current local date", () => {
    const page = createPage(null);
    page.context.updateSunMoon({
        time: ["2026-12-30", "2026-12-31"],
        sunrise: ["2026-12-30T08:12", "2026-12-31T08:13"],
        sunset: ["2026-12-30T16:30", "2026-12-31T16:29"],
        sunshine_duration: [19800, 18000],
        moonrise: ["2026-12-30T13:15", "2026-12-31T14:10"],
        moonset: ["2026-12-31T02:05", "2027-01-01T03:12"],
        moon_phase: [0.5, 0.125]
    }, "2026-12-31T06:00");

    assert.equal(page.context.document.getElementById("sunrise-time").textContent, "08:13");
    assert.equal(page.context.document.getElementById("moonrise-time").textContent, "14:10");
    assert.equal(page.context.document.getElementById("moon-phase").textContent, "Zunehmende Sichel");
});

test("all moon phase values map to their matching names and icons", () => {
    const page = createPage(null);
    const expected = [
        [0, "Neumond", "new"],
        [0.125, "Zunehmende Sichel", "waxing-crescent"],
        [0.25, "Erstes Viertel", "first-quarter"],
        [0.375, "Zunehmender Mond", "waxing-gibbous"],
        [0.5, "Vollmond", "full"],
        [0.625, "Abnehmender Mond", "waning-gibbous"],
        [0.75, "Letztes Viertel", "last-quarter"],
        [0.875, "Abnehmende Sichel", "waning-crescent"],
        [1, "Neumond", "new"]
    ];

    for (const [value, name, icon] of expected) {
        const phase = page.context.getMoonPhase(value);
        assert.equal(phase.name, name);
        assert.equal(phase.icon, icon);
    }
});

test("missing sun and moon values show placeholders", () => {
    const page = createPage(null);
    page.context.updateSunMoon({
        time: ["2026-12-30"],
        sunrise: [null],
        sunset: [],
        sunshine_duration: [-1],
        moonrise: [null],
        moonset: [null],
        moon_phase: [NaN]
    }, "2026-12-30T12:00");

    assert.equal(page.context.document.getElementById("sunrise-time").textContent, "--:--");
    assert.equal(page.context.document.getElementById("sunset-time").textContent, "--:--");
    assert.equal(page.context.document.getElementById("sunshine-duration").textContent, "--");
    assert.equal(page.context.document.getElementById("moonrise-time").textContent, "--:--");
    assert.equal(page.context.document.getElementById("moonset-time").textContent, "--:--");
    assert.equal(page.context.document.getElementById("moon-phase").textContent, "--");
    assert.equal(page.context.document.getElementById("moon-icon").src, "svg/moon-new.svg");
});

test("a failed calendar request does not block weather cards", async () => {
    const page = createPage(() => ({
        json: async () => { throw new SyntaxError("invalid JSON"); }
    }));

    await Promise.all([
        page.context.loadCalendarDisplay(),
        page.context.refresh()
    ]);

    assert.ok(page.calls.some(url => url.includes("open-meteo.com")));
    assert.equal(page.forecast.days.length, 1);
    assert.equal(page.forecast.days[0].querySelector(".sm-day-events"), null);
    assert.equal(page.errors.length, 1);
});

test("network, HTTP, invalid JSON, and invalid formats clear calendar details", async t => {
    const failures = [
        ["network", () => { throw new Error("offline"); }],
        ["HTTP", () => jsonResponse({ error: "failure" }, { ok: false, status: 500 })],
        ["invalid JSON", () => ({ json: async () => { throw new SyntaxError("invalid JSON"); } })],
        ["invalid format", () => jsonResponse({ events: [] })]
    ];

    for (const [name, response] of failures) {
        await t.test(name, async () => {
            const page = createPage(() => response());
            await page.context.loadWether();
            await page.context.loadCalendarDisplay();

            assert.equal(page.forecast.days[0].querySelector(".sm-day-events"), null);
            assert.equal(page.errors.length, 1);
        });
    }
});

test("successful empty calendars still show that there are no events", async () => {
    const page = createPage(() => jsonResponse([]));
    await page.context.loadWether();
    await page.context.loadCalendarDisplay();

    const eventList = page.forecast.days[0].querySelector(".sm-day-events");
    assert.ok(eventList);
    assert.equal(eventList.children[0].textContent, "Keine Termine");
});

test("calendar failures remove old details and a later success restores them", async () => {
    let response = jsonResponse([event]);
    const page = createPage(() => response);
    await page.context.loadWether();
    await page.context.loadCalendarDisplay();
    assert.ok(page.forecast.days[0].querySelector(".sm-day-event"));

    response = () => { throw new Error("offline"); };
    await page.context.loadCalendarDisplay();
    assert.equal(page.forecast.days[0].querySelector(".sm-day-events"), null);

    response = jsonResponse([event]);
    await page.context.loadCalendarDisplay();
    assert.ok(page.forecast.days[0].querySelector(".sm-day-event"));
});