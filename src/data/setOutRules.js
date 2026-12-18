// Residential trash rules from NYC311 that the pickup schedule does not already show.
// Per-stream set-out times live in zones.js `streams`. Review against the source when DSNY updates it.
export const trashRulesSource = ['https://portal.311.nyc.gov/article/?kanumber=KA-02086', 'NYC311 · Residential trash rules']
export const multiunitProgram = 'https://www.nyc.gov/site/dsny/resources/building-management/multiunit-building-collection-program.page'
export const collectionLaws = 'https://www.nyc.gov/site/dsny/collection/residents/collection-laws-residents.page'

export const setOutRules = [
  ['Containers', [
    'Buildings with 1–9 units must put trash in an official NYC Bin. There is no limit on the number of bins.',
    'Buildings with 10 or more units can use leak-proof bins of 55 gallons or less with tight lids, or securely tied, heavy-duty, opaque black plastic bags.',
    'Liners are optional. Standard kitchen bags are not heavy-duty, so put them inside a bin.',
    'Do not use blue, red, clear or other colored bags for regular trash.',
    'Dumpsters must always have securely fitting covers or lids.',
    'Do not use another person’s or business’s containers without permission, or leave waste in front of a property other than the one where it was generated.',
  ]],
  ['Appliances with CFCs', [
    'Set them out between 6 PM and midnight the evening before your scheduled CFC and Freon removal appointment.',
  ]],
  ['Buildings with 9 or more units', [
    'Owners of buildings with 9 or more units and a janitorial staff can apply to set out waste from 4 AM to 7 AM on collection day instead.',
    'Applications are open only from January 1 to January 31 each year. Approved buildings use the alternate time from April 1 through March 31 of the next year.',
    'Enrolled buildings may set out waste only from 4 AM to 7 AM on collection day. Setting out at any other time, including the evening before, can lead to a fine. Two such fines can remove the building from the program.',
  ], [multiunitProgram, 'Multiunit Building Collection Program']],
  ['Fines', [
    'Property owners are responsible for making sure all of a building’s waste is set out correctly. Fines can rise with each violation in a 12-month period.',
    'Wrong set-out time, day or method: $50 first offense, $100 second, $200 third and after.',
    'Broken bin or spilling waste: $50, $100, then $200.',
    'A 1–9 unit building not using a lidded bin of 55 gallons or less for trash: $50, $100, then $200. Recycling can still go out in clear bags.',
    'Not separating compost or recycling from trash: $25, $50, then $100 for buildings with 1–8 units, and $100, $200, then $300 for buildings with 9 or more units.',
  ], [collectionLaws, 'Collection laws for residents']],
  ['Good to know', [
    'Do not remove items or bags other residents have set out. Only authorized Department of Sanitation workers or agents may collect them.',
    'NYC no longer has public dumps. DSNY Special Waste Drop-Off Sites take items such as batteries, paint and motor oil, but not bulk items.',
  ]],
]
