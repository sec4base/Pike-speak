// Simple CSV Parser — Papa Parse compatible API subset
(function (global) {
  "use strict";

  function parseCSV(input, config) {
    config = config || {};
    var delimiter = config.delimiter || ",";
    var header = config.header !== false;
    var skipEmpty = config.skipEmptyLines !== false;

    var text = typeof input === "string" ? input : "";
    var lines = [];
    var row = [];
    var cell = "";
    var inQuotes = false;
    var i = 0;

    while (i < text.length) {
      var ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < text.length && text[i + 1] === '"') {
            cell += '"';
            i += 2;
          } else {
            inQuotes = false;
            i++;
          }
        } else {
          cell += ch;
          i++;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
          i++;
        } else if (ch === delimiter) {
          row.push(cell.trim());
          cell = "";
          i++;
        } else if (ch === "\r" || ch === "\n") {
          row.push(cell.trim());
          cell = "";
          if (ch === "\r" && i + 1 < text.length && text[i + 1] === "\n") i++;
          if (!skipEmpty || row.some(function (c) { return c !== ""; })) {
            lines.push(row);
          }
          row = [];
          i++;
        } else {
          cell += ch;
          i++;
        }
      }
    }
    // Last row
    if (cell || row.length > 0) {
      row.push(cell.trim());
      if (!skipEmpty || row.some(function (c) { return c !== ""; })) {
        lines.push(row);
      }
    }

    var data = [];
    var fields = [];

    if (header && lines.length > 0) {
      fields = lines[0];
      for (var r = 1; r < lines.length; r++) {
        var obj = {};
        for (var c = 0; c < fields.length; c++) {
          obj[fields[c]] = lines[r][c] || "";
        }
        data.push(obj);
      }
    } else {
      data = lines;
    }

    return { data: data, meta: { fields: fields }, errors: [] };
  }

  var Papa = {
    parse: function (input, config) {
      config = config || {};
      if (input instanceof File) {
        var reader = new FileReader();
        reader.onload = function (e) {
          var result = parseCSV(e.target.result, config);
          if (config.complete) config.complete(result);
        };
        reader.onerror = function (e) {
          if (config.error) config.error(e);
        };
        reader.readAsText(input);
      } else {
        return parseCSV(input, config);
      }
    }
  };

  global.Papa = Papa;

})(typeof window !== "undefined" ? window : this);
