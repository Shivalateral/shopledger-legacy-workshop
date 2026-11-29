'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function recordedOrder(items, coupon) {
  const billed = pricing.computeTotals(items, coupon);
  return {
    items: items,
    coupon: coupon,
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    total: billed.total
  };
}

test('CURRENT BEHAVIOUR: invoice matches billed HSN GST when an order line has no gstRate', function () {
  // This mirrors the line shape created by routes/orders.js and uses no persisted data.
  const items = [
    { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 100, qty: 1 }
  ];
  const billed = pricing.computeTotals(items, '');
  const invoiceFigures = invoice.computeInvoiceFigures(recordedOrder(items, ''));

  assert.deepEqual(
    {
      subtotal: invoiceFigures.subtotal,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      displayedGstPercent: invoiceFigures.rows[0].gstPercent
    },
    {
      subtotal: billed.subtotal,
      tax: billed.tax,
      cgst: billed.cgst,
      sgst: billed.sgst,
      total: billed.total,
      displayedGstPercent: billed.lines[0].gstPercent
    }
  );
});

test('CURRENT BEHAVIOUR: invoice matches billed mixed-slab SAVE10 discount and GST', function () {
  // This mirrors stored order lines: HSN is present, gstRate is not.
  const items = [
    { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 500, qty: 1 },
    { id: 2, sku: 'TEA-001', name: 'Tea', hsn: '0902', price: 500, qty: 1 }
  ];
  const billed = pricing.computeTotals(items, 'SAVE10');
  const invoiceFigures = invoice.computeInvoiceFigures(recordedOrder(items, 'SAVE10'));

  assert.deepEqual(
    {
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      displayedGstPercents: invoiceFigures.rows.map(function (row) { return row.gstPercent; })
    },
    {
      subtotal: billed.subtotal,
      discount: billed.discount,
      tax: billed.tax,
      cgst: billed.cgst,
      sgst: billed.sgst,
      total: billed.total,
      displayedGstPercents: billed.lines.map(function (line) { return line.gstPercent; })
    }
  );
});

test('CURRENT BEHAVIOUR: invoice uses recorded totals for a coupon that is now inactive', function () {
  const items = [
    { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 1000, qty: 1 }
  ];
  const order = {
    items: items,
    coupon: 'DIWALI20',
    subtotal: 1000,
    discount: 200,
    tax: 40,
    total: 840
  };
  const invoiceFigures = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    {
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      total: invoiceFigures.total,
      displayedGstPercent: invoiceFigures.rows[0].gstPercent,
      lineTax: invoiceFigures.rows[0].lineTax
    },
    { subtotal: 1000, discount: 200, tax: 40, total: 840, displayedGstPercent: 5, lineTax: 40 }
  );
});
