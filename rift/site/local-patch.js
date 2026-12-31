(function () {
  var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function relDay(n) {
    var d = new Date();
    d.setDate(d.getDate() + (Number(n) || 0));
    return days[d.getDay()];
  }

  window.relDay = relDay;
})();
