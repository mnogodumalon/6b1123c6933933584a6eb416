/**
 * pages — the plan's DESIGNED public pages as data: ONE spec per page (`orchestrator/pagespec.py`), generated
 * from plan + structure. Its parts are in the plural (sources with their role, creates, selections,
 * counters, previews, extras); `src/config/entries.ts` and `src/config/lists.ts` are VIEWS of it.
 */
import type { PageSpec } from '@/lib/journey/pageSpec';

/** slug → the page's spec. Empty when the plan has no designed page shape. */
export const PAGES: Record<string, PageSpec> = {
  "reservieren": {
    "slug": "reservieren",
    "shape": "entry",
    "frame": {
      "link": null
    },
    "sources": [
      {
        "role": "subject",
        "entity": "auffuehrungen",
        "parentRef": null,
        "mode": "all",
        "conditions": [
          {
            "field": "status",
            "value": "verkauf_offen"
          }
        ],
        "maxRecords": null,
        "title": "titel",
        "body": [
          "beginn",
          "anzahl_plaetze"
        ],
        "scopedByDoor": false
      },
      {
        "role": "count",
        "entity": "reservierte_plaetze",
        "per": "auffuehrung",
        "reads": [
          "auffuehrung",
          "reihe",
          "platznummer",
          "status"
        ],
        "readsAlso": []
      }
    ],
    "creates": [
      {
        "role": "main",
        "entity": "reservierungen",
        "fields": [
          {
            "key": "besucher_vorname",
            "required": true
          },
          {
            "key": "besucher_nachname",
            "required": true
          },
          {
            "key": "email",
            "required": false
          },
          {
            "key": "telefon",
            "required": false
          },
          {
            "key": "anzahl_erwachsene",
            "required": false
          },
          {
            "key": "anzahl_ermaessigt",
            "required": false
          },
          {
            "key": "freunde",
            "required": false
          }
        ],
        "systemFields": [],
        "deviceFields": [],
        "keyField": "reservierungscode",
        "linkRef": null,
        "shownRef": "auffuehrung"
      },
      {
        "role": "children",
        "entity": "reservierte_plaetze",
        "fields": [
          {
            "key": "reihe",
            "required": true
          },
          {
            "key": "platznummer",
            "required": true
          },
          {
            "key": "preisart",
            "required": true
          }
        ],
        "systemFields": [],
        "deviceFields": [],
        "keyField": null,
        "ref": "reservierung",
        "subjectRef": "auffuehrung"
      }
    ],
    "selections": [
      {
        "kind": "one",
        "field": "auffuehrung",
        "source": "auffuehrungen"
      }
    ],
    "counters": [
      {
        "kind": "capacity",
        "stock": "anzahl_plaetze",
        "quantity": null,
        "waitlist": null,
        "mode": "count",
        "of": {
          "entity": "reservierte_plaetze",
          "per": "auffuehrung"
        },
        "free": {
          "statusField": "status",
          "freeKeys": [
            "storniert"
          ]
        }
      }
    ],
    "previews": [
      {
        "field": "gesamtpreis",
        "tree": {
          "op": "add",
          "left": {
            "op": "mul",
            "left": {
              "kind": "field",
              "key": "anzahl_erwachsene"
            },
            "right": {
              "kind": "literal",
              "value": 14
            }
          },
          "right": {
            "op": "mul",
            "left": {
              "kind": "field",
              "key": "anzahl_ermaessigt"
            },
            "right": {
              "kind": "literal",
              "value": 9
            }
          }
        }
      }
    ],
    "extras": [],
    "reads": {
      "auffuehrungen": [
        "status",
        "anzahl_plaetze"
      ]
    }
  }
};
