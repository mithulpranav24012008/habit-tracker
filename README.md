# Unbroken

A habit tracker for the browser. No account and no server: your habits stay on your device, and it works offline.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/demo-dark.png">
  <img src="docs/demo-light.png" alt="Unbroken with sample data. Each habit is a chain of linked days ending in a large circle for today, above a map of the last year.">
</picture>

- Daily habits, chosen weekdays, or a number of times a week
- Streaks that respect days off, and skip days that hold the chain
- A day that can end after midnight, for late nights
- Mark or correct any past day, and see the last year at a glance
- Reminders through your own calendar, backup and restore, light and dark

## Run

Needs Node 22.12 or newer.

```bash
git clone https://github.com/mithulpranav24012008/habit-tracker.git
cd habit-tracker
npm install
npm run build && npm run preview
```

Then open http://localhost:4199. For development, use `npm run dev`. For tests, use `npm test`.

To use it on a phone, host the `dist` folder on any static host with HTTPS, then add it to the home screen.

## How streaks work

The rules are written above `stats` in `src/lib/habits.ts` and tested in `src/lib/habits.test.ts`. Days are stored as calendar dates, never as moments in time, so clock changes and travel cannot break a streak. Changing a schedule applies from that day on.

## Credits

Made with the [`/search` skill from studythenbuild](https://github.com/mithulpranav24012008/studythenbuild), as its example project.

Built with React, Dexie, Vite and vite-plugin-pwa. Typefaces: Instrument Sans and Instrument Serif (SIL Open Font License). Agent skills used: datetime-correctness (Adam Wanninger, MIT), vitest (Anthony Fu, MIT) and taste-skill (Leonxlnx, MIT). Ideas were learned from DoHabit, Iotawise, HabitSync, Habitica and OpenHabitTracker. No code was copied from them.

## License

MIT
