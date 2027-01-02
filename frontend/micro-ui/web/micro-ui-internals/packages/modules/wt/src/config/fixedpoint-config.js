/**
 * Config for the Emergency Fixed Point (WT Fixed Point) create form.
 * This is completely separate from the regular WT / MT / TP create flow.
 * All routes, keys, and component references are prefixed with "fp" or "fp-".
 */
export const fixedPointConfig = [
  {
    head: "FP_INFO",
    body: [
      {
        route: "fp-info",
        component: "EmergencyFixedPointInfoPage",
        nextStep: "fp-applicant-details",
        key: "fpInfoDetails",
      },
    ],
  },
  {
    head: "ES_TITLE_APPLICANT_DETAILS",
    body: [
      {
        route: "fp-applicant-details",
        component: "EmergencyFixedPointApplicantDetails",
        withoutLabel: true,
        key: "owner",
        type: "component",
        nextStep: "fp-address-details",
        isMandatory: true,
        texts: {
          header: "ES_APPLICANT_DETAILS",
        },
        timeLine: [
          {
            currentStep: 1,
            actions: "ES_APPLICANT_DETAILS",
          },
        ],
      },
    ],
  },
  {
    head: "ES_TITLE_ADDRESS_DETAILS",
    body: [
      {
        route: "fp-address-details",
        component: "AddressDetails",
        withoutLabel: true,
        key: "address",
        type: "component",
        isMandatory: true,
        nextStep: "fp-dispatch-details",
        texts: {
          header: "ES_ADDRESS_DETAILS",
        },
        timeLine: [
          {
            currentStep: 2,
            actions: "ES_ADDRESS_DETAILS",
          },
        ],
      },
    ],
  },
  {
    head: "WT_DISPATCH_DETAILS",
    body: [
      {
        route: "fp-dispatch-details",
        component: "EmergencyFixedPointDispatchDetails",
        withoutLabel: true,
        key: "dispatchDetails",
        type: "component",
        isMandatory: true,
        nextStep: "fp-request-details",
        texts: {
          header: "WT_DISPATCH_DETAILS",
        },
        timeLine: [
          {
            currentStep: 3,
            actions: "WT_DISPATCH_DETAILS",
          },
        ],
      },
    ],
  },
  {
    head: "FP_REQUEST_DETAILS",
    body: [
      {
        route: "fp-request-details",
        component: "EmergencyFixedPointRequestDetails",
        withoutLabel: true,
        key: "requestDetails",
        type: "component",
        isMandatory: true,
        nextStep: null,
        texts: {
          submitBarLabel: "CS_COMMON_SAVE",
          header: "WT_REQUEST_DETAILS",
        },
        timeLine: [
          {
            currentStep: 4,
            actions: "ES_REQUEST_DETAILS",
          },
        ],
      },
    ],
  },
];

