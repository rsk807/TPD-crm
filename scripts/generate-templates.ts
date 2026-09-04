import fs from "fs";
import path from "path";
import * as XLSX from "xlsx";

// Ensure output directory exists
const targetDir = path.join(process.cwd(), "public", "templates");
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

// Headers exactly as requested by the user
const headers = [
  "Contact Name",
  "Company Name",
  "Email ID",
  "Direct Mobile No",
  "Alternate Contact Number",
  "Designation",
  "Industry Vertical",
  "DPIIT Number",
  "Website URL",
  "LinkedIn URL",
  "City",
  "Campaign Source",
  "Budget Pool",
  "Priority",
  "Assigned Sales Agent",
  "Tags",
  "Client Remarks",
  "Status"
];

// 3 realistic sample rows
const data = [
  [
    "Rohan Sharma",
    "Vertex Tech Solutions",
    "rohan.sharma@vertextech.com",
    "+91 98765 43210",
    "+91 98765 43211",
    "CTO",
    "SaaS",
    "DPIIT-78901",
    "https://vertextech.com",
    "https://linkedin.com/in/rohansharma-vertex",
    "Mumbai",
    "Google Ads",
    50000,
    "High",
    "officeman1997@gmail.com",
    "Cloud, SaaS",
    "Looking for customized enterprise CRM cloud integration service.",
    "NEW"
  ],
  [
    "Sarah Jenkins",
    "Apex Healthcare Ltd",
    "s.jenkins@apexhealth.co.uk",
    "+44 7911 123456",
    "",
    "Procurement Manager",
    "Healthcare",
    "",
    "https://apexhealth.co.uk",
    "https://linkedin.com/company/apex-healthcare",
    "London",
    "LinkedIn",
    120000,
    "Urgent",
    "",
    "Enterprise, Medical",
    "Requires security compliance audit checklist and multi-user portal access.",
    "CONTACTED"
  ],
  [
    "Amir Patel",
    "Innova Fin Solutions",
    "amir@innovafin.in",
    "+91 81234 56789",
    "+91 81234 98765",
    "Founder",
    "FinTech",
    "DPIIT-12345",
    "https://innovafin.in",
    "https://linkedin.com/in/amirpatel-innova",
    "Bengaluru",
    "Website Inquiry",
    25000,
    "Medium",
    "",
    "FinTech, Startup",
    "Interested in automated pre-sales qualification funnel.",
    "QUALIFIED"
  ]
];

// Helper to generate CSV manually to ensure robust format
function generateCSV(headerList: string[], rowList: any[][]): string {
  const formatCell = (val: any) => {
    if (val === null || val === undefined) return '""';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headerList.map(formatCell).join(",")];
  for (const row of rowList) {
    lines.push(row.map(formatCell).join(","));
  }
  return lines.join("\n");
}

// 1. Generate PNG/CSV template
const csvContent = generateCSV(headers, data);
const csvPath = path.join(targetDir, "leads-import-template.csv");
fs.writeFileSync(csvPath, csvContent, "utf-8");
console.log(`CSV Template generated successfully at: ${csvPath}`);

// 2. Generate Real Excel workbook (.xlsx) using SheetJS
const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, "Leads Import Template");

const xlsxPath = path.join(targetDir, "leads-import-template.xlsx");
XLSX.writeFile(wb, xlsxPath);
console.log(`XLSX Template generated successfully at: ${xlsxPath}`);
