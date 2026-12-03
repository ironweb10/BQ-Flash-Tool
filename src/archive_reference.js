'use strict';

const REQUESTS = [
  {
    name: 'Login (required when opening bq_flash_tool.exe)',
    method: 'POST',
    url: 'https://flashtool-auth-dot-bq-kiton.appspot.com/_ah/api/auth/v1/signIn/',
    body: '{ "username": "<user>", "password": "<password>" }',
    source: 'bq_flash_tool_release.pyc (login_url)',
    status: 'Dead. BQ\'s Google App Engine project was shut down between 2016 and 2020.',
    archiveNote: 'Dynamic POST endpoint with a JSON body; the Wayback Machine cannot hold a usable copy of a login.',
    waybackSearch: 'https://web.archive.org/web/*/flashtool-auth-dot-bq-kiton.appspot.com*',
  },
  {
    name: 'Firmware lookup / hard reset by serial number',
    method: 'GET',
    url: 'http://devices.bq.com/api/getHardReset/{serialNumber}',
    source: 'bq_flash_tool_release.pyc (ws_unformatted_url, _check_for_firmware)',
    status: 'Dead (backend no longer exists).',
    archiveNote: 'Parameterised by serial number, so it is not indexed. It returned JSON with the model, channel and a "url" field pointing to the firmware ZIP in Google Cloud Storage.',
  },
  {
    name: 'Direct firmware ZIP download',
    method: 'GET',
    url: 'https://storage.googleapis.com/otas/{year}/Smartphones/{Model_codename}/{branch}/{version}_{date}-{codename}_bq-user-{build}-Fastboot-FW.zip',
    source: 'URL pattern seen in community threads (HTCMania and others) for many BQ models.',
    status: 'Dead. The Google Cloud Storage bucket was removed on 1 March 2021.',
    archiveNote: 'Static files, so many are archived. Known working examples: web.archive.org/web/20201206131144/https://storage.googleapis.com/otas/2017/Smartphones/Aquaris_U2/2.2.0/2.2.0_20191023-1200-yamcha_bq-user-2011-Fastboot-FW.zip and web.archive.org/web/20201010053513/https://storage.googleapis.com/otas/2018/Smartphones/Aquaris_X2/Pie/2.3.9/2.3.9_20200511-1450-zangya_bq-user-1342-FW.zip. For another model, search the Wayback Machine for storage.googleapis.com/otas/*<model name>*.',
    waybackSearch: 'https://web.archive.org/web/*/storage.googleapis.com/otas/*',
  },
  {
    name: 'Windows USB/ADB/fastboot drivers (bq_Handset_USB_driver.exe)',
    method: 'GET',
    url: 'https://storage.googleapis.com/otas/Tools/bq_Handset_USB_driver.exe',
    source: 'Official BQ links quoted in community forums.',
    status: 'Dead (same bucket, removed in 2021).',
    archiveNote: 'The same drivers ship inside this app (drivers folder): use the Drivers page instead.',
    waybackSearch: 'https://web.archive.org/web/*/storage.googleapis.com/otas/Tools*',
  },
  {
    name: 'BQ Firmware Flash Tool v5 installer',
    method: 'GET',
    url: 'https://storage.googleapis.com/support-files.bq.com/BQ%20Firmware%20Flash%20Tool%205-Customer.zip',
    source: 'Official link quoted in community forums.',
    status: 'Dead: "NoSuchBucket" (the support-files.bq.com bucket was deleted).',
    archiveNote: 'Archived and confirmed working: web.archive.org/web/20201012205453/https://storage.googleapis.com/support-files.bq.com/BQ%20Firmware%20Flash%20Tool%205-Customer.zip',
    waybackSearch: 'https://web.archive.org/web/*/support-files.bq.com*',
  },
  {
    name: 'Server-signed unlock code ("unlock-code") for models without local OEM unlock',
    method: 'GET',
    url: 'https://flashtoolunlocker-dot-bq-kiton.appspot.com/_ah/api/flashtoolunlocker/v2/unlock/{serialNumber}',
    altUrl: 'https://websatbq.smartlabs.es/seleccion (web portal that sent the file by email once the API stopped responding)',
    source: 'Strings from QTFlashTool.exe plus several community threads.',
    status: 'Dead. The API stopped in October (threads from 2020) and the web portal was suspended on 12 November, returning 404.',
    archiveNote: 'The code was signed by BQ\'s server for each serial number, so an archived copy of the form is useless and nothing can regenerate it without BQ\'s private key. Models that require this method cannot be unlocked by software.',
  },
  {
    name: 'Telemetry events (no functional impact)',
    method: 'POST',
    url: 'https://flashtool-events-dot-bq-kiton.appspot.com/_ah/api/flashtoolEvents/v1/register',
    source: 'bq_flash_tool_release.pyc (register_event_url)',
    status: 'Dead, like the rest of *-dot-bq-kiton.appspot.com. It only sent usage statistics.',
    archiveNote: 'Nothing worth recovering.',
  },
];

module.exports = { REQUESTS };
