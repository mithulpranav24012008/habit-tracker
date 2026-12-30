# Unbroken

A habit tracker for the browser. No account and no server: your habits stay on your device, and it works offline.

**[Try it](https://mithulpranav24012008.github.io/habit-tracker/)**. Your habits are kept in your own browser, so download a backup from Settings now and then.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/demo-dark.png">
  <img src="docs/demo-light.png" alt="Unbroken with sample data. Each habit is a chain of linked days ending in a large circle for today, above a map of the last year.">
</picture>

- Daily habits, chosen weekdays, or a number of times a week
- Streaks that respect days off, and skip days that hold the chain
- A day that can end after midnight, for late nights
- Mark or correct any past day, and see the last year at a glance
- Reminders through your own calendar, backup and restore, light and dark

## Install on a phone

Open the link above. On an iPhone, open it in Safari, tap the menu beside the address, then Share, View More, and Add to Home Screen. Do this before adding habits: the installed app may not share data with Safari. On Android, use Install app in Chrome's menu.

## Run it yourself

Needs Node 22.12 or newer.

```bash
git clone https://github.com/mithulpranav24012008/habit-tracker.git
cd habit-tracker
npm install
npm run build && npm run preview
```

Then open http://localhost:4199. For development, use `npm run dev`. For tests, use `npm test`.

The `dist` folder works from any static host with HTTPS, in any folder. Pushing to `main` tests this copy and publishes it to GitHub Pages.

## How streaks work

The rules are written above `stats` in `src/lib/habits.ts` and tested in `src/lib/habits.test.ts`. Days are stored as calendar dates, never as moments in time, so clock changes and travel cannot break a streak. Changing a schedule applies from that day on.

## Credits

Made with the [`/search` skill from studythenbuild](https://github.com/mithulpranav24012008/studythenbuild), as its example project.

Built with React, Dexie, Vite and vite-plugin-pwa. Typefaces: Instrument Sans and Instrument Serif (SIL Open Font License). Agent skills used: datetime-correctness (Adam Wanninger, MIT), vitest (Anthony Fu, MIT) and taste-skill (Leonxlnx, MIT). Ideas were learned from DoHabit, Iotawise, HabitSync, Habitica and OpenHabitTracker. No code was copied from them.

## License

MIT
