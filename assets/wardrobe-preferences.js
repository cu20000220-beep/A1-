'use strict';
(() => {
  const comfortOptions = [
    ['any', '착용감 선호 없음', 'No comfort preference'],
    ['roomy', '여유로운 착용감', 'Room to move'],
    ['stretch', '신축성 우선', 'Prioritize stretch'],
    ['breathable', '통기성 우선', 'Prioritize breathability'],
    ['active', '활동성 우선', 'Prioritize mobility']
  ];
  const styleOptions = [
    ['any', '스타일 선호 없음', 'No style preference'],
    ['minimal', '미니멀', 'Minimal'],
    ['casual', '캐주얼', 'Casual'],
    ['classic', '클래식', 'Classic'],
    ['streetwear', '스트리트웨어', 'Streetwear']
  ];
  const measurementLabels = [
    ['chest', '가슴둘레 (cm)', 'Chest circumference (cm)'],
    ['waist', '허리둘레 (cm)', 'Waist circumference (cm)'],
    ['hips', '골반둘레 (cm)', 'Hip circumference (cm)'],
    ['inseam', '안쪽 다리 길이 (cm)', 'Inseam (cm)']
  ];

  function create(target, onChange, { prefix = 'shopping', includeMeasurements = true } = {}) {
    const I = window.A1I18n;
    if (!target || !I || typeof onChange !== 'function') return null;
    I.register({
      ...Object.fromEntries([...comfortOptions, ...styleOptions, ...measurementLabels].map(([, ko, en]) => [ko, en])),
      '착용 선호와 사이즈 · 선택': 'Wear preferences and size · optional',
      '선호 착용감': 'Preferred feel',
      '선호 스타일': 'Preferred style',
      '원하는 사이즈': 'Preferred size',
      '판매자 표기 그대로 입력하세요. 예: M': 'Use the seller’s size label, such as M.',
      '입력한 선호와 신체 치수는 이 기기에서만 사용합니다. 사진에서 실측값을 계산하지 않습니다.': 'Preferences and measurements stay on this device. Measurements are not calculated from photos.'
    });
    const node = (tag, label) => {
      const element = document.createElement(tag);
      if (label) I.setText(element, label);
      return element;
    };
    const details = node('details');
    details.className = 'shopping-proportion-measurements wardrobe-preferences';
    details.append(node('summary', '착용 선호와 사이즈 · 선택'));
    const fields = node('fieldset');
    fields.className = 'shopping-proportion-fields';
    fields.append(node('legend', '착용 선호와 사이즈 · 선택'));
    fields.firstChild.className = 'sr-only';

    function addField(input, label, key) {
      input.id = prefix + '-wardrobe-' + key;
      const field = node('label');
      field.htmlFor = input.id;
      field.append(node('span', label), input);
      fields.append(field);
    }
    function addSelect(options, label, key) {
      const select = node('select');
      for (const [value, copy] of options) {
        const option = node('option', copy);
        option.value = value;
        select.append(option);
      }
      addField(select, label, key);
      return select;
    }
    const comfort = addSelect(comfortOptions, '선호 착용감', 'comfort');
    const style = addSelect(styleOptions, '선호 스타일', 'style');
    const measurements = new Map();
    let size;
    if (includeMeasurements) {
      size = node('input');
      size.type = 'text';
      size.maxLength = 30;
      size.autocomplete = 'off';
      size.placeholder = '판매자 표기 그대로 입력하세요. 예: M';
      addField(size, '원하는 사이즈', 'size');
      for (const [key, label] of measurementLabels) {
        const input = node('input');
        input.type = 'number';
        input.inputMode = 'decimal';
        input.min = '1';
        input.max = '300';
        input.step = '.1';
        input.autocomplete = 'off';
        addField(input, label, key);
        measurements.set(key, input);
      }
    }
    fields.addEventListener('change', onChange);
    details.append(fields, node('p', '입력한 선호와 신체 치수는 이 기기에서만 사용합니다. 사진에서 실측값을 계산하지 않습니다.'));
    target.append(details);

    function current() {
      const entered = {};
      for (const [key, input] of measurements) {
        if (input.validity.valid && Number.isFinite(input.valueAsNumber)) entered[key] = input.valueAsNumber;
      }
      return { comfort: comfort.value, style: style.value, size: size?.value.trim() || '', measurements: entered };
    }
    function clear() {
      comfort.value = style.value = 'any';
      if (size) size.value = '';
      for (const input of measurements.values()) input.value = '';
    }
    return Object.freeze({ current, clear });
  }

  window.A1WardrobePreferences = Object.freeze({ create });
})();
