// Xử lý ngày theo giờ Việt Nam
const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
});

// Date -> 'YYYY-MM-DD'
function formatDate(date) {
  return formatter.format(date);
}

// Số ngày từ joinedAt ('YYYY-MM-DD') đến hôm nay
function daysSince(joinedAt, now) {
  return Math.round((Date.parse(formatDate(now)) - Date.parse(joinedAt)) / 86400000);
}

module.exports = { formatDate, daysSince };
