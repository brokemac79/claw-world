// A recorded, fictional local rehearsal. test/tokyo.test.mjs recreates every field.
export const trace = [
  {
    "at": 1797148140000,
    "desk": "TYO",
    "file": "Claw Desk 1.8\n変更点: Calendar sync\n",
    "build": "failed",
    "tokyo": "not-delivered",
    "expectedSHA256": "d39414fa17bb2a76636e798d0d5dafd3c94d6e6c89c30e106273eb3bf8ab2228",
    "bundleSHA256": "275c224818b85e03e681b8877645a42157a2e04b253028c2c0b018df709e397b",
    "inboxSHA256": null
  },
  {
    "at": 1797149580000,
    "desk": "LON",
    "file": "Claw Desk 1.8\n変更点: Calendar sync\nRollback: 1.7\n",
    "build": "passed",
    "tokyo": "not-delivered",
    "expectedSHA256": "d39414fa17bb2a76636e798d0d5dafd3c94d6e6c89c30e106273eb3bf8ab2228",
    "bundleSHA256": "d39414fa17bb2a76636e798d0d5dafd3c94d6e6c89c30e106273eb3bf8ab2228",
    "inboxSHA256": null
  },
  {
    "at": 1797149640000,
    "desk": "TYO",
    "file": "Claw Desk 1.8\n変更点: Calendar sync\nRollback: 1.7\n",
    "build": "passed",
    "tokyo": "received",
    "expectedSHA256": "d39414fa17bb2a76636e798d0d5dafd3c94d6e6c89c30e106273eb3bf8ab2228",
    "bundleSHA256": "d39414fa17bb2a76636e798d0d5dafd3c94d6e6c89c30e106273eb3bf8ab2228",
    "inboxSHA256": "d39414fa17bb2a76636e798d0d5dafd3c94d6e6c89c30e106273eb3bf8ab2228"
  }
]
