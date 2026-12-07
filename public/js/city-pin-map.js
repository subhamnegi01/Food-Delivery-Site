/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — Shared Indian City-to-PIN Code Mapping & Serviceability Validator
 * Works in both Node.js (backend) and Browser (frontend) via UMD.
 * ═══════════════════════════════════════════════════════════════════════════════
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.KhaanaPinMap = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  const CITY_PIN_MAP = {
    'Delhi NCR': { prefixes: ['110'], defaultPin: '110001' },
    'Noida': { prefixes: ['201'], defaultPin: '201301' },
    'Gurgaon': { prefixes: ['122'], defaultPin: '122001' },
    'Mumbai': { prefixes: ['400'], defaultPin: '400001' },
    'Pune': { prefixes: ['411', '412'], defaultPin: '411001' },
    'Nagpur': { prefixes: ['440', '441'], defaultPin: '440001' },
    'Nashik': { prefixes: ['422'], defaultPin: '422001' },
    'Bengaluru': { prefixes: ['560'], defaultPin: '560001' },
    'Mysuru': { prefixes: ['570'], defaultPin: '570001' },
    'Mangaluru': { prefixes: ['575'], defaultPin: '575001' },
    'Hyderabad': { prefixes: ['500'], defaultPin: '500001' },
    'Warangal': { prefixes: ['506'], defaultPin: '506001' },
    'Chennai': { prefixes: ['600'], defaultPin: '600001' },
    'Madurai': { prefixes: ['625'], defaultPin: '625001' },
    'Coimbatore': { prefixes: ['641'], defaultPin: '641001' },
    'Kolkata': { prefixes: ['700'], defaultPin: '700001' },
    'Darjeeling': { prefixes: ['734'], defaultPin: '734101' },
    'Siliguri': { prefixes: ['734'], defaultPin: '734001' },
    'Jaipur': { prefixes: ['302'], defaultPin: '302001' },
    'Udaipur': { prefixes: ['313'], defaultPin: '313001' },
    'Jodhpur': { prefixes: ['342'], defaultPin: '342001' },
    'Ahmedabad': { prefixes: ['380'], defaultPin: '380001' },
    'Surat': { prefixes: ['395'], defaultPin: '395001' },
    'Vadodara': { prefixes: ['390'], defaultPin: '390001' },
    'Lucknow': { prefixes: ['226'], defaultPin: '226001' },
    'Varanasi': { prefixes: ['221'], defaultPin: '221001' },
    'Agra': { prefixes: ['282'], defaultPin: '282001' },
    'Kanpur': { prefixes: ['208'], defaultPin: '208001' },
    'Amritsar': { prefixes: ['143'], defaultPin: '143001' },
    'Ludhiana': { prefixes: ['141'], defaultPin: '141001' },
    'Jalandhar': { prefixes: ['144'], defaultPin: '144001' },
    'Chandigarh': { prefixes: ['160'], defaultPin: '160017' },
    'Panchkula': { prefixes: ['134'], defaultPin: '134109' },
    'Murthal': { prefixes: ['131'], defaultPin: '131027' },
    'Kochi': { prefixes: ['682'], defaultPin: '682001' },
    'Thiruvananthapuram': { prefixes: ['695'], defaultPin: '695001' },
    'Kozhikode': { prefixes: ['673'], defaultPin: '673001' },
    'Goa': { prefixes: ['403'], defaultPin: '403001' },
    'Panaji': { prefixes: ['403'], defaultPin: '403001' },
    'Calangute': { prefixes: ['403'], defaultPin: '403516' },
    'Indore': { prefixes: ['452'], defaultPin: '452001' },
    'Bhopal': { prefixes: ['462'], defaultPin: '462001' },
    'Gwalior': { prefixes: ['474'], defaultPin: '474001' },
    'Patna': { prefixes: ['800'], defaultPin: '800001' },
    'Gaya': { prefixes: ['823'], defaultPin: '823001' },
    'Bhubaneswar': { prefixes: ['751'], defaultPin: '751001' },
    'Puri': { prefixes: ['752'], defaultPin: '752001' },
    'Guwahati': { prefixes: ['781'], defaultPin: '781001' },
    'Shillong': { prefixes: ['793'], defaultPin: '793001' },
    'Srinagar': { prefixes: ['190'], defaultPin: '190001' },
    'Jammu': { prefixes: ['180'], defaultPin: '180001' },
    'Dehradun': { prefixes: ['248'], defaultPin: '248001' },
    'Rishikesh': { prefixes: ['249'], defaultPin: '249201' },
    'Mussoorie': { prefixes: ['248'], defaultPin: '248179' },
    'Shimla': { prefixes: ['171'], defaultPin: '171001' },
    'Manali': { prefixes: ['175'], defaultPin: '175131' },
    'Visakhapatnam': { prefixes: ['530'], defaultPin: '530001' },
    'Vijayawada': { prefixes: ['520'], defaultPin: '520001' },
    'Ranchi': { prefixes: ['834'], defaultPin: '834001' },
    'Jamshedpur': { prefixes: ['831'], defaultPin: '831001' },
    'Raipur': { prefixes: ['492'], defaultPin: '492001' },
  };

  function normalizeCityKey(city) {
    const clean = String(city || '').trim().toLowerCase();
    if (!clean) return '';
    if (clean === 'delhi' || clean === 'new delhi') return 'delhi ncr';
    if (clean === 'bangalore') return 'bengaluru';
    if (clean === 'bombay') return 'mumbai';
    if (clean === 'calcutta') return 'kolkata';
    if (clean === 'madras') return 'chennai';
    if (clean === 'trivandrum') return 'thiruvananthapuram';
    if (clean === 'cochin') return 'kochi';
    if (clean === 'vizag') return 'visakhapatnam';
    return clean;
  }

  function findCityEntry(city) {
    const key = normalizeCityKey(city);
    if (!key) return null;
    for (const [name, info] of Object.entries(CITY_PIN_MAP)) {
      if (name.toLowerCase() === key) {
        return { name, ...info };
      }
    }
    return null;
  }

  function getDefaultPinForCity(city) {
    return findCityEntry(city)?.defaultPin || '110001';
  }

  function findCityByPin(pin) {
    const cleanPin = String(pin || '').replace(/\D/g, '').trim();
    if (cleanPin.length < 3) return null;
    const prefix = cleanPin.slice(0, 3);
    for (const [name, info] of Object.entries(CITY_PIN_MAP)) {
      if (info.prefixes.includes(prefix)) {
        return name;
      }
    }
    return null;
  }

  function validateCityPinServiceability(restaurantCity, pinCode) {
    const cleanPin = String(pinCode || '').replace(/\D/g, '').trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      return {
        valid: false,
        reason: 'INVALID_FORMAT',
        message: 'Please enter a valid 6-digit Indian PIN code.',
      };
    }

    const entry = findCityEntry(restaurantCity);
    if (!entry) {
      return { valid: true, city: restaurantCity, pin: cleanPin, message: 'Serviceable' };
    }

    const prefix = cleanPin.slice(0, 3);
    if (entry.prefixes.includes(prefix)) {
      return {
        valid: true,
        city: entry.name,
        pin: cleanPin,
        message: `✓ Deliverable in ${entry.name} (${cleanPin})`,
      };
    }

    const pinCity = findCityByPin(cleanPin);
    const pinCityHint = pinCity ? ` (${pinCity})` : '';
    const expectedPrefixes = entry.prefixes.map((p) => `${p}xxx`).join(' / ');
    return {
      valid: false,
      reason: 'CITY_MISMATCH',
      expectedCity: entry.name,
      expectedPrefixes: entry.prefixes,
      pinCity: pinCity || '',
      message: `Sorry, this restaurant in ${entry.name} does not deliver to PIN ${cleanPin}${pinCityHint}. Please enter a valid ${entry.name} PIN code (${expectedPrefixes}) or switch your city.`,
    };
  }

  return {
    CITY_PIN_MAP,
    normalizeCityKey,
    findCityEntry,
    getDefaultPinForCity,
    findCityByPin,
    validateCityPinServiceability,
  };
}));
