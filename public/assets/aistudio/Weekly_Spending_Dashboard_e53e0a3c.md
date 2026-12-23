# 📅 

```dataviewjs
const dailyNotesFolder = '"02 - Personal/Daily"';

// Figure out this week's Monday and Sunday
const today = dv.date("today");
const dayOfWeek = today.weekday; // Luxon: 1 = Monday ... 7 = Sunday
const monday = today.minus({ days: dayOfWeek - 1 });
const sunday = monday.plus({ days: 6 });

dv.header(3, `Week of ${monday.toFormat("MMM d")} – ${sunday.toFormat("MMM d, yyyy")}`);

// Collect every entry (income + spending) that falls within this week
let weekEntries = [];
for (const page of dv.pages(dailyNotesFolder)) {
  const pageDate = page.file.day;
  if (!pageDate) continue;
  if (pageDate.toMillis() < monday.toMillis() || pageDate.toMillis() > sunday.toMillis()) continue;

  for (const item of page.file.lists) {
    if (item.amount) {
      weekEntries.push({ ...item, day: pageDate, link: page.file.link });
    }
  }
}

// One spending table per day, Monday through Sunday
let weekTotal = 0;
for (let i = 0; i < 7; i++) {
  const d = monday.plus({ days: i });
  const daySpending = weekEntries.filter(l =>
    l.category && l.day.toFormat("yyyy-MM-dd") === d.toFormat("yyyy-MM-dd")
  );

  dv.header(4, d.toFormat("cccc, MMM d"));

  if (daySpending.length === 0) {
    dv.paragraph("*No spending logged.*");
    continue;
  }

  const dayTotal = daySpending.reduce((a, l) => a + Number(l.amount), 0);
  weekTotal += dayTotal;

  dv.table(["Item", "Amount", "Category"],
    daySpending.map(l => [l.item, `₱${Number(l.amount).toFixed(2)}`, l.category])
  );
  dv.paragraph(`**Day total: ₱${dayTotal.toFixed(2)}**`);
}

dv.header(3, `Weekly Spending Total: ₱${weekTotal.toFixed(2)}`);

// Separate table: all money received this week
dv.header(3, "💰 Money Received This Week");
const weekIncome = weekEntries.filter(l => l.source);

if (weekIncome.length === 0) {
  dv.paragraph("*No income logged this week.*");
} else {
  const incomeTotal = weekIncome.reduce((a, l) => a + Number(l.amount), 0);
  dv.table(["Date", "Item", "Amount", "Source"],
    weekIncome.map(l => [l.day.toFormat("ccc, MMM d"), l.item, `₱${Number(l.amount).toFixed(2)}`, l.source])
  );
  dv.paragraph(`**Total received: ₱${incomeTotal.toFixed(2)}**`);
}
```<u></u>