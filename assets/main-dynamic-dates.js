(() => {
const define = (tag, elementClass) => {
  if (!customElements.get(tag)) customElements.define(tag, elementClass);
};

class DynamicDates extends HTMLElement {
  constructor() {
    super();
    this.dateFormat = this.dataset.dateFormat;
    this.days = this.rearrangeDays(this.dataset.dayLabels.split(","));
    this.months = this.dataset.monthLabels.split(",");
    this.elementsToChange = this.querySelectorAll('[data-dynamic-date="true"]');
    this.insertDates();
    checkDateValidity(currentDate);
    document.addEventListener("shopify:section:load", () => {
      this.insertDates();
    });
  }

  insertDates() {
    this.elementsToChange.forEach(element => {
      const template = element.dataset.text;
      const minDays = parseInt(element.dataset.minDays);
      const maxDays = parseInt(element.dataset.maxDays);
      const startDate = addDays(currentDate, minDays);
      const endDate = addDays(currentDate, maxDays);
      const startDateText = this.formatDate(startDate, this.ordinalSuffix(startDate.getDate()));
      const endDateText = this.formatDate(endDate, this.ordinalSuffix(endDate.getDate()));

      element.innerHTML = template
        .replace("[start_date]", startDateText)
        .replace("[end_date]", endDateText);
    });
  }

  ordinalSuffix(day) {
    if (day === 1 || day === 21 || day === 31) return "st";
    if (day === 2 || day === 22) return "nd";
    if (day === 3 || day === 23) return "rd";
    return "th";
  }

  padNumber(value) {
    return String(value).length > 1 ? String(value) : "0" + value;
  }

  formatDate(date, suffix) {
    const day = date.getDate();
    const monthName = this.months[date.getMonth()];
    const dayName = this.days[date.getDay()];

    if (this.dateFormat === "day_dd_mm") return dayName + ", " + day + ". " + monthName;
    if (this.dateFormat === "mm_dd") return monthName + " " + day + suffix;
    if (this.dateFormat === "dd_mm") return day + ". " + monthName;
    if (this.dateFormat === "dd_mm_no_dot") return day + " " + monthName;
    if (this.dateFormat === "day_dd_mm_numeric") {
      return dayName + ", " + this.padNumber(day) + ". " + this.padNumber(date.getMonth() + 1) + ".";
    }
    if (this.dateFormat === "dd_mm_numeric") {
      return this.padNumber(day) + ". " + this.padNumber(date.getMonth() + 1) + ".";
    }
    return dayName + ", " + monthName + " " + day + suffix;
  }

  rearrangeDays(days) {
    days.unshift(days[6]);
    days.length = 7;
    return days;
  }
}
define("dynamic-dates", DynamicDates);
})();
