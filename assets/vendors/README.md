# Vendor logos

Drop logo files here with the exact filenames below (PNG or SVG, roughly square,
transparent background preferred). The app shows each cert's vendor badge in
tables; if a file is missing, a coloured letter chip is shown instead — so adding
logos is incremental.

| Vendor          | Filename                  |
|-----------------|---------------------------|
| Cisco           | `cisco.png`               |
| Microsoft Azure | `microsoft-azure.png`     |
| AWS             | `aws.png`                 |
| Fortinet        | `fortinet.png`            |
| VMware          | `vmware.png`              |
| Palo Alto       | `palo-alto.png`           |
| Huawei          | `huawei.png`              |
| Oracle          | `oracle.png`              |
| Juniper         | `juniper.png`             |
| Commvault       | `commvault.png`           |
| Other           | `other.png`               |

To add a new vendor, add the entry to `config.js` under `vendors` and also to the
`VENDOR_LOGOS` map in `app.js`.
