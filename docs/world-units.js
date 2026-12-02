"use strict";

const WorldUnits = (() => {
  const perMeter = 100;
  const number = (value,digits=2) => {
    const scale=10**digits;
    return String(Math.round((value+Math.sign(value)*Number.EPSILON)*scale)/scale);
  };
  const meters = value => number(value / perMeter);
  const distance = value => meters(value) + " m";
  const speed = value => meters(value) + " m/s";
  return {number,meters,distance,speed};
})();
