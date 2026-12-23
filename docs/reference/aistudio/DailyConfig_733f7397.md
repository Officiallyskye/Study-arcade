# Daily config

Options, icons and heading names for the daily note UI. Edit the block below, then run "Daily UI: Reload config" (it also reloads when you save this note).

- A group such as `mood` is replaced whole when you set it, so list every option you want.
- Icon values are Iconize / Lucide names such as `LiSmile`.
- `headings` is the heading text each widget attaches to; icon shortcodes in the heading are ignored.
- `new_notes_exclude` lists folders that never appear under "New notes".

```yaml
daily_folder: 02 - Personal/Daily
headings:
  tracker: Tracker
  tasks: Tasks
  new_notes: New notes
  budget: Budget
  received: Received
  spent: Spent
currency: ₱
locale: en-PH
new_notes_exclude:
  - Templates
  - 02 - Personal/Daily
  - Scripts
fields:
day_type:
  Class: LiSchool
  Duty: LiStethoscope
  Study: LiBookOpen
  Rest: LiBed
  Free: LiPartyPopper
  Holiday: LiStar
mood:
  Great: LiLaugh
  Good: LiSmile
  Okay: LiMeh
  Rough: LiFrown
  Bad: LiAnnoyed
energy:
  High: LiBatteryFull
  Medium: LiBatteryMedium
  Low: LiBatteryLow
weather:
  Sunny: LiSun
  Cloudy: LiCloudSun
  Rainy: LiCloudRain
  Stormy: LiCloudLightning
  Cold: LiSnowflake
  Typhoon: LiTornado
  Blazing: LiThermometerSun
  Windy: LiWind
location:
  Home: LiHouse
  Apartment: LiBuilding
  School: LiGraduationCap
  Hospital: LiHospital
  Café: LiCoffee
  Out: LiFootprints
cat:
  food: LiUtensils
  transport: LiBus
  school: LiGraduationCap
  load: LiSmartphone
  wants: LiShoppingBag
  bills: LiReceipt
  other: LiSparkles
ui:
  sleep: LiMoon
  pin: LiMapPin
  minus: LiMinus
  plus: LiPlus
  event: LiCalendarHeart
  image: LiImagePlus
  spent: LiArrowUpRight
  received: LiArrowDownLeft
  check: LiCheck
```
