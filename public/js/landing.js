/**
 * Landing page — syncs voice picker to form hidden input.
 * Works with both old .voice-picker and new .mockup-voice-picker.
 */
(function () {
  var hiddenInput = document.getElementById('voice-hidden');
  var radios = document.querySelectorAll('input[name="voice"]');

  radios.forEach(function (radio) {
    radio.addEventListener('change', function () {
      if (hiddenInput) hiddenInput.value = radio.value;
    });
  });
})();
