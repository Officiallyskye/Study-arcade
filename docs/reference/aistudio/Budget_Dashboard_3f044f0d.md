
[[Weekly Spending Dashboard]]
# :FasMoneyBill1Wave: Finance Dashboard

```dataviewjs
const dailyNotesFolder = '"02 - Personal/Daily"';

let allEntries = [];
for (const page of dv.pages(dailyNotesFolder)) {
  for (const item of page.file.lists) {
    if (item.amount) {
      allEntries.push({ ...item, path: page.file.path, link: page.file.link });
    }
  }
}

const income = allEntries.filter(l => l.source);
const spending = allEntries.filter(l => l.category);

const totalIncome = income.reduce((a, l) => a + Number(l.amount), 0);
const totalSpent = spending.reduce((a, l) => a + Number(l.amount), 0);
const balance = totalIncome - totalSpent;

dv.header(3, `Net Balance: ₱${balance.toFixed(2)}`);
dv.paragraph(`Total received: ₱${totalIncome.toFixed(2)} | Total spent: ₱${totalSpent.toFixed(2)}`);
```

---

## :LiArrowBigDownDash: Recent Income
```dataviewjs
const dailyNotesFolder = '"02 - Personal/Daily"';
let income = [];
for (const page of dv.pages(dailyNotesFolder)) {
  for (const item of page.file.lists) {
    if (item.amount && item.source) {
      income.push({
        link: page.file.link,
        path: page.file.path,
        item: item.item,
        amount: item.amount,
        source: item.source
      });
    }
  }
}
income.sort(function(a, b) { return b.path.localeCompare(a.path); });
income = income.slice(0, 15);

dv.table(["Date", "Item", "Amount", "Source"], income.map(function(l) {
  return [l.link, l.item, l.amount, l.source];
}));
```

## :LiArrowBigUpDash: Recent Spending
```dataviewjs
const dailyNotesFolder = '"02 - Personal/Daily"';
let spending = [];
for (const page of dv.pages(dailyNotesFolder)) {
  for (const item of page.file.lists) {
    if (item.amount && item.category) {
      spending.push({
        link: page.file.link,
        path: page.file.path,
        item: item.item,
        amount: item.amount,
        category: item.category
      });
    }
  }
}
spending.sort(function(a, b) { return b.path.localeCompare(a.path); });
spending = spending.slice(0, 15);

dv.table(["Date", "Item", "Amount", "Category"], spending.map(function(l) {
  return [l.link, l.item, l.amount, l.category];
}));
```

## :LiAreaChart: Spending by Category
```dataviewjs
const spending = dv.pages('"02 - Personal/Daily"').file.lists
  .where(l => l.amount && l.category);

const grouped = {};
for (const l of spending) {
  const cat = l.category ?? "uncategorized";
  grouped[cat] = (grouped[cat] ?? 0) + Number(l.amount);
}

const rows = Object.entries(grouped)
  .sort((a,b) => b[1] - a[1])
  .map(([cat, total]) => [cat, `₱${total.toFixed(2)}`]);

dv.table(["Category", "Total"], rows);
```

## :LiCalendar: Monthly Summary
```dataviewjs
const dailyNotesFolder = '"02 - Personal/Daily"';
const months = {};

for (const page of dv.pages(dailyNotesFolder)) {
  const pageDate = page.file.day;
  if (!pageDate) continue;
  const key = pageDate.toFormat("yyyy-MM");
  for (const item of page.file.lists) {
    if (!item.amount) continue;
    if (!months[key]) months[key] = { income: 0, spent: 0 };
    if (item.source) months[key].income += Number(item.amount);
    if (item.category) months[key].spent += Number(item.amount);
  }
}

const rows = Object.entries(months)
  .sort((a,b) => b[0].localeCompare(a[0]))
  .map(([month, v]) => [month, `₱${v.income.toFixed(2)}`, `₱${v.spent.toFixed(2)}`, `₱${(v.income - v.spent).toFixed(2)}`]);

dv.table(["Month", "Received", "Spent", "Net"], rows);
```