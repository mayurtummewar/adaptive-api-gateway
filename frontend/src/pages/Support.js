import React from 'react';
import { Link, useLocation } from 'react-router-dom';

const supportContent = {
  '/support/faq': {
    title: 'Frequently Asked Questions',
    intro: 'Quick answers about shopping with TechMart.',
    sections: [
      ['How do I place an order?', 'Add products to your cart, complete your personal and shipping details, select a payment method, and place the order.'],
      ['How can I check my order status?', 'Open Track Order in the footer and enter the order ID shown after checkout. No account sign-in is needed.'],
      ['Can I change my order?', 'Contact support as soon as possible with your order ID. Changes depend on the current order status.'],
      ['Which payment methods are available?', 'Cash on delivery and demo card checkout are available. Demo card details are not processed or saved.'],
    ],
  },
  '/support/shipping': {
    title: 'Shipping Policy',
    intro: 'Delivery details and order tracking.',
    paragraph: 'Orders are shipped to the delivery address entered at checkout, including the apartment or unit details. Shipping is currently free. Delivery timing may vary by destination; customers can check the latest order progress at any time using the order ID provided after checkout.',
  },
  '/support/returns': {
    title: 'Return Policy',
    intro: 'We want you to be happy with your purchase.',
    paragraph: 'To request a return, contact TechMart support with your order ID and the item details. Items should be unused and include their original packaging and accessories. Return eligibility and next steps are confirmed by support. Any applicable refund will be arranged after the return is reviewed.',
  },
  '/support/contact': {
    title: 'Contact Us',
    intro: 'Our support team can help with orders, delivery, and product questions.',
    sections: [
      ['Email', 'support@techmart.com'],
      ['Phone', '+1 (555) 123-4567'],
      ['When you contact us', 'Include your order ID when asking about an existing order.'],
    ],
  },
  '/support/warranty': {
    title: 'Warranty',
    intro: 'Warranty coverage depends on the product and its manufacturer.',
    paragraph: 'Warranty coverage, duration, and exclusions vary by product and manufacturer. Customers should refer to the product documentation for applicable terms. For assistance, contact TechMart support with the order ID, product name, and a description of the issue.',
  },
};

export default function Support() {
  const { pathname } = useLocation();
  const page = supportContent[pathname] || supportContent['/support/faq'];

  return (
    <div className="min-h-screen pt-24 pb-16 bg-gray-50/50">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-primary-600 transition-colors">← <span>TechMart home</span></Link>
        <div className="mt-5 mb-8">
          <p className="text-sm text-primary-600 font-semibold uppercase tracking-wide mb-2">Support</p>
          <h1 className="section-title mb-3">{page.title}</h1>
          <p className="text-gray-500">{page.intro}</p>
        </div>
        {page.paragraph ? (
          <section className="card p-6 sm:p-8">
            <p className="text-gray-600 leading-8">{page.paragraph}</p>
          </section>
        ) : <div className="space-y-4">
          {page.sections.map(([heading, body]) => (
            <section key={heading} className="card p-5 sm:p-6">
              <h2 className="font-display font-bold text-ink mb-2">{heading}</h2>
              <p className="text-sm text-gray-500 leading-relaxed">{body}</p>
            </section>
          ))}
        </div>}
        <div className="mt-7 text-sm text-gray-500">Need help with an order? <Link to="/track-order" className="text-primary-600 font-semibold">Track it here</Link>.</div>
      </div>
    </div>
  );
}
