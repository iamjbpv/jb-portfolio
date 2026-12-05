/* Replays the admin-ajax / REST responses recorded at export time. */
(function ($) {
  var DATA = window.__STATIC_DATA__ || { ajax: {}, media: [] };
  var realAjax = $.ajax;
  $.ajax = function (opts) {
    var url = (opts && opts.url) || '';
    var res;
    if (url.indexOf('admin-ajax') !== -1) {
      var d = opts.data || {};
      var key = [d.action, d.offset, d.post_type || '', d.cat || '', d.search || ''].join('|');
      res = DATA.ajax[key] || '';
    } else if (url.indexOf('wp-json') !== -1) {
      res = DATA.media;
    } else {
      return realAjax.apply(this, arguments);
    }
    var dfd = $.Deferred();
    if (opts.beforeSend) opts.beforeSend();
    setTimeout(function () {
      if (opts.success) opts.success(res);
      dfd.resolve(res);
    }, 300);
    return dfd.promise();
  };
})(jQuery);
