/* How the voice should say names and terms.
   Changes only what the voice hears; captions and page text stay the same.
   Used by read-aloud.js and voice-anim.js. To add a word, add one line:
     [/\bword\b/g, 'how to say it'],
   Write the "how to say it" part the way an English reader would sound it out. */
(function () {
  var LIST = [
    // networking
    [/\brouter(s?)\b/gi, 'rowter$1'],
    [/\bI²C\b|\bI2C\b/g, 'I squared C'],
    [/\bUART\b/g, 'you art'],
    [/\bMQTT\b/g, 'M Q T T'],
    [/\bCEC\b/g, 'C E C'],
    [/\bnmap\b/g, 'N map'],
    // Linux and tools
    [/\bsystemd\b/g, 'system D'],
    [/\bsystemctl\b/g, 'system control'],
    [/\bjournalctl\b/g, 'journal control'],
    [/\bsudo\b/g, 'soo doo'],
    [/\bchmod\b/g, 'C H mod'],
    [/\bchown\b/g, 'C H own'],
    [/\bls\b/g, 'L S'],
    [/\bcron\b/g, 'kron'],
    [/\bYAML\b/g, 'yammel'],
    [/(^|\s)\.env\b/g, '$1dot env'],
    [/\bREADME\b/gi, 'read me'],
    [/\bGitHub\b/g, 'Git Hub'],
    [/\bVS Code\b/g, 'V S Code'],
    [/\bPlatformIO\b/g, 'Platform I O'],
    [/\bCadQuery\b/g, 'Cad Query'],
    [/\bFreeCAD\b/g, 'Free cad'],
    [/\bThree\.js\b/g, 'Three J S'],
    [/\bCI\/CD\b/g, 'C I, C D'],
    [/\bGPIO\b/g, 'G P I O'],
    // hardware
    [/\bWS2812\b/g, 'W S twenty-eight twelve'],
    [/\bESP32\b/g, 'E S P thirty-two'],
    [/\bLEDs\b/g, 'L E Ds'],
    [/\bLED\b/g, 'L E D'],
    [/\bPico\b/g, 'Peeko'],
    // DiGiKits names
    [/\bDiGiKits\b/gi, 'Didgee Kits'],
    [/\bDigitLab\b/g, 'Digit Lab'],
    [/\bDIB\b/g, 'D I B'],
    [/\bHST\b/g, 'H S T'],
    [/\bCRA\b/g, 'C R A']
  ];
  window.dgkSay = function (t) {
    t = String(t);
    for (var i = 0; i < LIST.length; i++) t = t.replace(LIST[i][0], LIST[i][1]);
    return t;
  };
  // Default voice order: on-device first, then the device's own language
  // (en-CA, en-US...), then other English voices. A voice the person picked always wins.
  window.dgkVoiceSort = function (a, b) {
    if (a.localService !== b.localService) return a.localService ? -1 : 1;
    var want = (navigator.language || 'en-US').toLowerCase();
    function rank(v) {
      var l = (v.lang || '').toLowerCase().replace('_', '-');
      if (l === want) return 0;
      if (l === 'en-ca' || l === 'en-us') return 1;
      return 2;
    }
    return (rank(a) - rank(b)) || a.name.localeCompare(b.name);
  };
  // Suggested voices (Edge): used when the person hasn't picked one yet
  window.dgkPreferred = function (v) { return /Microsoft (Clara|Jenny)/i.test(v.name); };
  window.dgkLangRank = function (v) {
    var want = (navigator.language || 'en-US').toLowerCase(), l = (v.lang || '').toLowerCase().replace('_', '-');
    return l === want ? 0 : (l === 'en-ca' || l === 'en-us') ? 1 : 2;
  };
})();
