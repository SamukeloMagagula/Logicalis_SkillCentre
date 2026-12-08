window.CONFIG = {
  // Supported currencies for cert prices. "code" is the ISO 4217 code stored
  // in the DB; "symbol" is used for display. Add more as needed.
  currencies: [
    { code: "ZAR", symbol: "R",   label: "ZAR · South African Rand" },
    { code: "USD", symbol: "$",   label: "USD · US Dollar" },
    { code: "EUR", symbol: "€",   label: "EUR · Euro" },
    { code: "GBP", symbol: "£",   label: "GBP · British Pound" },
    { code: "AUD", symbol: "A$",  label: "AUD · Australian Dollar" },
    { code: "AED", symbol: "AED", label: "AED · UAE Dirham" }
  ],
  defaultCurrency: "ZAR",

  vendors: [
    "Cisco",
    "Microsoft Azure",
    "AWS",
    "Fortinet",
    "VMware",
    "Palo Alto",
    "Huawei",
    "Oracle",
    "Juniper",
    "Other"
  ],

  managers: [
    "Tanya"
  ],

  departments: [
    "Networks",
    "Cloud & Platforms",
    "Security",
    "End User Computing",
    "Service Desk",
    "Automation",
    "Marketing & Sales",
    "Governance, Risk & Compliance",
    "Operations"
  ],

  offices: [
    "Sandton",
    "Plattekloof",
    "Durban",
    "Harmony",
    "Remote"
  ],

  titles: [
    "Automation Engineer",
    "Network Engineer",
    "Senior Network Engineer",
    "Desktop Support Engineer",
    "Governance, Risk and Compliance Engineer",
    "Security Engineer",
    "Platform and Compute Engineer",
    "Endpoint Protection Engineer",
    "Service Desk Agent",
    "Solutions Architect",
    "Service Desk Engineer"
  ],

  // These drive the "In Progress" view. Keep "Booked" and "Studying" in the list
  // or the In Progress tab will be empty.
  statuses: [
    "Passed",
    "Booked",
    "Rebooked",
    "Studying",
    "Failed",
    "Expired"
  ],

  // Catalog of certs people can be assigned. Vendor must match one from "vendors" above.
  certs: [
    { name: "CCNA",            vendor: "Cisco",           logoFile: "ccna.png" },
    { name: "CCNP Enterprise", vendor: "Cisco",           logoFile: "ccnp-enterprise.png" },
    { name: "CCIE Enterprise", vendor: "Cisco",           logoFile: "ccie-enterprise.png" },
    { name: "AZ-104",          vendor: "Microsoft Azure", logoFile: "az-104.png" },
    { name: "AZ-900",          vendor: "Microsoft Azure", logoFile: "az-900.png" },
    { name: "AZ-305",          vendor: "Microsoft Azure", logoFile: "az-305.png" },
    { name: "SC-900",          vendor: "Microsoft Azure", logoFile: "sc-900.png" },
    { name: "SC-500",          vendor: "Microsoft Azure" },
    { name: "AWS SAA-C03",     vendor: "AWS",             logoFile: "aws-saa-c03.png" },
    { name: "NSE 4",           vendor: "Fortinet",        logoFile: "fcp-secure-networking.png" },
    { name: "NSE 6",           vendor: "Fortinet",        logoFile: "fcp-secure-networking.png" },
    { name: "NSE 7",           vendor: "Fortinet",        logoFile: "fcss-secure-networking.png" },
    { name: "VCP-DCV",         vendor: "VMware",          logoFile: "vcp-dcv.png" },
    { name: "Commvault Certified Engineer", vendor: "Commvault", logoFile: "commvault-certified-engineer.png" },
    { name: "PCNSA",           vendor: "Palo Alto",       logoFile: "pcnsa.png" }
  ],

  // Next-cert recommendations: holding the key suggests the listed certs.
  skillPaths: {
    "CCNA":            ["CCNP Enterprise"],
    "CCNP Enterprise": ["CCIE Enterprise"],
    "AZ-900":          ["AZ-104", "SC-900"],
    "AZ-104":          ["AZ-305"],
    "SC-900":          ["SC-500"],
    "NSE 4":           ["NSE 6"],
    "NSE 6":           ["NSE 7"]
  },

  // South African public universities + major private institutions.
  // Add more as needed (TVET colleges, international institutions, etc).
  universities: [
    "University of Cape Town (UCT)",
    "University of the Witwatersrand (Wits)",
    "Stellenbosch University",
    "University of Pretoria (UP)",
    "University of KwaZulu-Natal (UKZN)",
    "University of Johannesburg (UJ)",
    "Rhodes University",
    "North-West University (NWU)",
    "University of the Free State (UFS)",
    "Nelson Mandela University (NMU)",
    "University of Western Cape (UWC)",
    "University of South Africa (UNISA)",
    "Tshwane University of Technology (TUT)",
    "Cape Peninsula University of Technology (CPUT)",
    "Durban University of Technology (DUT)",
    "Vaal University of Technology (VUT)",
    "Central University of Technology (CUT)",
    "Mangosuthu University of Technology (MUT)",
    "University of Fort Hare",
    "University of Limpopo",
    "University of Venda",
    "University of Zululand",
    "Walter Sisulu University",
    "Sefako Makgatho Health Sciences University",
    "Sol Plaatje University",
    "University of Mpumalanga",
    "Belgium Campus",
    "IIE Varsity College",
    "IIE Rosebank College",
    "Boston City Campus",
    "Damelin",
    "Richfield Graduate Institute",
    "Milpark Education",
    "Regent Business School",
    "CTI Education Group (Pearson Institute)",
    "AFDA",
    "Other"
  ],

  // Qualification levels per NQF. Use the level string to drive sorting and
  // comparisons. Add more if needed.
  qualificationTypes: [
    "Higher Certificate",
    "National Diploma",
    "Advanced Diploma",
    "BTech",
    "Bachelor's Degree",
    "Honours",
    "Postgraduate Diploma",
    "Master's Degree",
    "MBA",
    "PhD / Doctorate",
    "Short Course / Certificate",
    "Other"
  ],

  // Common fields of study. Admins can also free-type a custom field at entry time.
  fieldsOfStudy: [
    "Computer Science",
    "Information Technology",
    "Information Systems",
    "Software Engineering",
    "Electrical Engineering",
    "Computer Engineering",
    "Data Science",
    "Artificial Intelligence",
    "Cybersecurity",
    "Business Information Systems",
    "Business Administration",
    "Management",
    "Finance",
    "Accounting",
    "Marketing",
    "Human Resources",
    "Industrial Engineering",
    "Mechanical Engineering",
    "Other"
  ],

  // Baseline certs expected for each department — recommended if the person
  // doesn't already hold or isn't working on them.
  departmentBaselines: {
    "Networks":                      ["CCNA"],
    "Cloud & Platforms":             ["AZ-900", "AZ-104"],
    "Security":                      ["SC-900", "NSE 4"],
    "End User Computing":            ["AZ-900"],
    "Service Desk":                  ["AZ-900"],
    "Automation":                    ["AZ-900"],
    "Governance, Risk & Compliance": ["SC-900"]
  }
};
