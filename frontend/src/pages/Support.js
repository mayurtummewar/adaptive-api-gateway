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
    paragraph: 'Orders are fulfilled using the shipping information submitted at checkout, including the recipient name, contact number, street address, apartment or unit, locality, region, postal code, and country. Customers are responsible for reviewing the delivery information for accuracy before submitting an order. Shipping is currently provided at no additional charge. Fulfilment and transit times may vary according to destination, product availability, carrier capacity, and other operational conditions. An order may progress through confirmation, pickup preparation, shipment, and delivery; the latest recorded status can be reviewed using the order ID supplied at checkout. If an address needs correction or delivery is delayed, contact support and provide the order ID. A request to change an address after dispatch may not be possible.',
  },
  '/support/returns': {
    title: 'Return Policy',
    paragraph: 'A return request must be submitted to TechMart support with the order ID, product name, and a description of the reason for return. Unless otherwise agreed by support, items must be unused and returned with their original packaging, labels, manuals, and included accessories. Return eligibility is assessed based on the product, its condition, and the circumstances of the request. Customers should obtain return instructions before sending an item; unauthorized or inadequately packaged returns may be delayed or declined. Where a return is approved, support will provide the applicable return process and explain any refund or replacement options. Any approved refund is processed after the returned item has been received and reviewed. This policy does not limit rights that may apply under local consumer protection law.',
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
    paragraph: 'Warranty coverage, duration, remedies, and exclusions are product-specific and may be provided by the manufacturer or another designated warranty provider. The applicable warranty terms are those supplied with the product or published by its manufacturer, including any requirements for proof of purchase, registration, authorized service, or proper use. Warranty coverage may exclude damage caused by accident, misuse, unauthorized modification, or normal wear, subject to the applicable terms and law. To request assistance, contact TechMart support with the order ID, product name, a description of the defect, and any relevant supporting information. TechMart can help identify the purchase and direct the customer to the applicable service process; the final coverage determination is made under the governing warranty terms.',
  },
  '/legal/privacy': {
    title: 'Privacy Notice',
    paragraph: 'TechMart processes account information, contact details, shipping information, order records, and related service data to operate the storefront, fulfil orders, provide customer support, and maintain the security of its services. Information is shared with service providers only as needed to provide those functions or comply with applicable legal obligations. Payment card details entered into the demo checkout are not transmitted to TechMart servers or retained. Customers should avoid entering real payment credentials in the demo card form. Account and order information is retained for operational, security, and legal purposes for an appropriate period. Requests concerning personal information may be submitted to support@techmart.com.',
  },
  '/legal/terms': {
    title: 'Terms of Use',
    paragraph: 'By accessing or using TechMart, customers agree to use the website lawfully and to provide accurate information when creating an account, placing an order, or requesting support. Product listings, prices, availability, and delivery estimates may be updated or corrected as information changes. An order submission is subject to acceptance, product availability, and applicable checkout validation. Customers are responsible for maintaining the confidentiality of their account credentials and for activity conducted through their account. Website content and services are provided subject to applicable law; nothing in these terms excludes rights that cannot lawfully be excluded. Questions about these terms may be directed to support@techmart.com.',
  },
  '/legal/cookies': {
    title: 'Cookie Notice',
    paragraph: 'TechMart uses browser storage and similar technologies to maintain essential application state, including authentication and user preferences, and to support the operation of the storefront. These technologies help keep a session available between page visits and allow the interface to provide account-specific functionality. Clearing browser storage may sign a customer out or reset locally retained preferences. TechMart does not use this notice to describe third-party advertising or analytics cookies. Customers can manage or clear browser storage through their browser settings; some account features may not operate correctly when essential storage is disabled.',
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
          <p className="text-xs uppercase tracking-widest text-gray-500 mb-2">TechMart / Information</p>
          <h1 className="text-3xl font-normal text-gray-900 mb-3">{page.title}</h1>
          {page.intro && <p className="text-sm text-gray-600">{page.intro}</p>}
        </div>
        {page.paragraph ? (
          <p className="max-w-none text-base leading-8 text-gray-800">{page.paragraph}</p>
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
