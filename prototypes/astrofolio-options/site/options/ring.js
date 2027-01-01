// ../../public/registry/zodiacs.registry.json
var zodiacs_registry_default = {
  name: "Zodiacs Official Registry",
  source: "https://zodiacs.org",
  sdk: "@zodiacs/sdk",
  version: "0.2.0",
  nativeChain: "solana",
  supportedChains: [
    {
      chain: "solana",
      kind: "native",
      tokenStandard: "SPL"
    },
    {
      chain: "base",
      chainId: 8453,
      kind: "bridged",
      tokenStandard: "ERC20"
    }
  ],
  assets: [
    {
      sign: "aries",
      displayName: "Aries",
      metadata: {
        element: "fire",
        modality: "cardinal",
        rulingPlanet: "Mars",
        archetype: "The Initiator",
        dateRange: "03-21 to 04-19",
        shortBio: "A cultural asset for symbolic identity expressed through origin, force, and first movement."
      },
      native: {
        sign: "aries",
        chain: "solana",
        kind: "native",
        tokenStandard: "SPL",
        address: "GhFiFrExPY3proVF96oth1gESWA5QPQzdtb8cy8b1YZv",
        decimals: 6,
        symbol: "ARIES",
        name: "Aries",
        isCanonicalOrigin: true,
        isOfficialRepresentation: true
      },
      representations: [
        {
          sign: "aries",
          chain: "solana",
          kind: "native",
          tokenStandard: "SPL",
          address: "GhFiFrExPY3proVF96oth1gESWA5QPQzdtb8cy8b1YZv",
          decimals: 6,
          symbol: "ARIES",
          name: "Aries",
          isCanonicalOrigin: true,
          isOfficialRepresentation: true
        },
        {
          sign: "aries",
          chain: "base",
          chainId: 8453,
          kind: "bridged",
          tokenStandard: "ERC20",
          address: "0x3ffB5282F5891Dd8c813E64059EdB0607537eC91",
          decimals: 6,
          symbol: "ARIES",
          name: "Aries",
          isCanonicalOrigin: false,
          isOfficialRepresentation: true,
          originChain: "solana",
          originAddress: "GhFiFrExPY3proVF96oth1gESWA5QPQzdtb8cy8b1YZv",
          bridge: {
            status: "official-bridged",
            protocol: "wormhole",
            sourceChain: "solana",
            destinationChain: "base",
            notes: "Official bridged Base representation deployed through Wormhole BridgeToken contracts."
          }
        }
      ]
    },
    {
      sign: "taurus",
      displayName: "Taurus",
      metadata: {
        element: "earth",
        modality: "fixed",
        rulingPlanet: "Venus",
        archetype: "The Steward",
        dateRange: "04-20 to 05-20",
        shortBio: "A cultural asset for ownership, form, value, and symbolic endurance."
      },
      native: {
        sign: "taurus",
        chain: "solana",
        kind: "native",
        tokenStandard: "SPL",
        address: "EjkkxYpfSwS6TAtKKuiJuNMMngYvumc1t1v9ZX1WJKMp",
        decimals: 6,
        symbol: "TAURUS",
        name: "Taurus",
        isCanonicalOrigin: true,
        isOfficialRepresentation: true
      },
      representations: [
        {
          sign: "taurus",
          chain: "solana",
          kind: "native",
          tokenStandard: "SPL",
          address: "EjkkxYpfSwS6TAtKKuiJuNMMngYvumc1t1v9ZX1WJKMp",
          decimals: 6,
          symbol: "TAURUS",
          name: "Taurus",
          isCanonicalOrigin: true,
          isOfficialRepresentation: true
        },
        {
          sign: "taurus",
          chain: "base",
          chainId: 8453,
          kind: "bridged",
          tokenStandard: "ERC20",
          address: "0xd5356c6E529569c6912978433DAfb7ca72B5f09C",
          decimals: 6,
          symbol: "TAURUS",
          name: "Taurus",
          isCanonicalOrigin: false,
          isOfficialRepresentation: true,
          originChain: "solana",
          originAddress: "EjkkxYpfSwS6TAtKKuiJuNMMngYvumc1t1v9ZX1WJKMp",
          bridge: {
            status: "official-bridged",
            protocol: "wormhole",
            sourceChain: "solana",
            destinationChain: "base",
            notes: "Official bridged Base representation deployed through Wormhole BridgeToken contracts."
          }
        }
      ]
    },
    {
      sign: "gemini",
      displayName: "Gemini",
      metadata: {
        element: "air",
        modality: "mutable",
        rulingPlanet: "Mercury",
        archetype: "The Messenger",
        dateRange: "05-21 to 06-20",
        shortBio: "A cultural asset for symbolic identity shaped by language, duality, and exchange."
      },
      native: {
        sign: "gemini",
        chain: "solana",
        kind: "native",
        tokenStandard: "SPL",
        address: "ARiZfq6dK19uNqxWyRudhbM2MswLyYhVUHdndGkffdGc",
        decimals: 6,
        symbol: "GEMINI",
        name: "Gemini",
        isCanonicalOrigin: true,
        isOfficialRepresentation: true
      },
      representations: [
        {
          sign: "gemini",
          chain: "solana",
          kind: "native",
          tokenStandard: "SPL",
          address: "ARiZfq6dK19uNqxWyRudhbM2MswLyYhVUHdndGkffdGc",
          decimals: 6,
          symbol: "GEMINI",
          name: "Gemini",
          isCanonicalOrigin: true,
          isOfficialRepresentation: true
        },
        {
          sign: "gemini",
          chain: "base",
          chainId: 8453,
          kind: "bridged",
          tokenStandard: "ERC20",
          address: "0x8F6eb25aB4CD2F8f064f7da5E35136D4EC600b4f",
          decimals: 6,
          symbol: "GEMINI",
          name: "Gemini",
          isCanonicalOrigin: false,
          isOfficialRepresentation: true,
          originChain: "solana",
          originAddress: "ARiZfq6dK19uNqxWyRudhbM2MswLyYhVUHdndGkffdGc",
          bridge: {
            status: "official-bridged",
            protocol: "wormhole",
            sourceChain: "solana",
            destinationChain: "base",
            notes: "Official bridged Base representation deployed through Wormhole BridgeToken contracts."
          }
        }
      ]
    },
    {
      sign: "cancer",
      displayName: "Cancer",
      metadata: {
        element: "water",
        modality: "cardinal",
        rulingPlanet: "Luna",
        archetype: "The Keeper",
        dateRange: "06-21 to 07-22",
        shortBio: "A cultural asset for memory, protection, belonging, and ancestral continuity."
      },
      native: {
        sign: "cancer",
        chain: "solana",
        kind: "native",
        tokenStandard: "SPL",
        address: "CmomKM8iPKRSMN7y1jqyW1QKj5bGoZmbvNZXWBJSUdnZ",
        decimals: 6,
        symbol: "CANCER",
        name: "Cancer",
        isCanonicalOrigin: true,
        isOfficialRepresentation: true
      },
      representations: [
        {
          sign: "cancer",
          chain: "solana",
          kind: "native",
          tokenStandard: "SPL",
          address: "CmomKM8iPKRSMN7y1jqyW1QKj5bGoZmbvNZXWBJSUdnZ",
          decimals: 6,
          symbol: "CANCER",
          name: "Cancer",
          isCanonicalOrigin: true,
          isOfficialRepresentation: true
        },
        {
          sign: "cancer",
          chain: "base",
          chainId: 8453,
          kind: "bridged",
          tokenStandard: "ERC20",
          address: "0xb9Fd3c3157C7b69260Ca285FbbC74F6309226378",
          decimals: 6,
          symbol: "CANCER",
          name: "Cancer",
          isCanonicalOrigin: false,
          isOfficialRepresentation: true,
          originChain: "solana",
          originAddress: "CmomKM8iPKRSMN7y1jqyW1QKj5bGoZmbvNZXWBJSUdnZ",
          bridge: {
            status: "official-bridged",
            protocol: "wormhole",
            sourceChain: "solana",
            destinationChain: "base",
            notes: "Official bridged Base representation deployed through Wormhole BridgeToken contracts."
          }
        }
      ]
    },
    {
      sign: "leo",
      displayName: "Leo",
      metadata: {
        element: "fire",
        modality: "fixed",
        rulingPlanet: "Sun",
        archetype: "The Sovereign",
        dateRange: "07-23 to 08-22",
        shortBio: "A cultural asset for presence, authorship, radiance, and recognition."
      },
      native: {
        sign: "leo",
        chain: "solana",
        kind: "native",
        tokenStandard: "SPL",
        address: "8Cd7wXoPb5Yt9cUGtmHNqAEmpMDrhfcVqnGbLC48b8Qm",
        decimals: 6,
        symbol: "LEO",
        name: "Leo",
        isCanonicalOrigin: true,
        isOfficialRepresentation: true
      },
      representations: [
        {
          sign: "leo",
          chain: "solana",
          kind: "native",
          tokenStandard: "SPL",
          address: "8Cd7wXoPb5Yt9cUGtmHNqAEmpMDrhfcVqnGbLC48b8Qm",
          decimals: 6,
          symbol: "LEO",
          name: "Leo",
          isCanonicalOrigin: true,
          isOfficialRepresentation: true
        },
        {
          sign: "leo",
          chain: "base",
          chainId: 8453,
          kind: "bridged",
          tokenStandard: "ERC20",
          address: "0x4f7B4c12DE5d47314C86Ed3BA25E289aA139CF75",
          decimals: 6,
          symbol: "LEO",
          name: "Leo",
          isCanonicalOrigin: false,
          isOfficialRepresentation: true,
          originChain: "solana",
          originAddress: "8Cd7wXoPb5Yt9cUGtmHNqAEmpMDrhfcVqnGbLC48b8Qm",
          bridge: {
            status: "official-bridged",
            protocol: "wormhole",
            sourceChain: "solana",
            destinationChain: "base",
            notes: "Official bridged Base representation deployed through Wormhole BridgeToken contracts."
          }
        }
      ]
    },
    {
      sign: "virgo",
      displayName: "Virgo",
      metadata: {
        element: "earth",
        modality: "mutable",
        rulingPlanet: "Mercury",
        archetype: "The Archivist",
        dateRange: "08-23 to 09-22",
        shortBio: "A cultural asset for craft, discernment, service, and exacting order."
      },
      native: {
        sign: "virgo",
        chain: "solana",
        kind: "native",
        tokenStandard: "SPL",
        address: "Ez4bst5qu5uqX3AntYWUdafw9XvtFeJ3gugytKKbSJso",
        decimals: 6,
        symbol: "VIRGO",
        name: "Virgo",
        isCanonicalOrigin: true,
        isOfficialRepresentation: true
      },
      representations: [
        {
          sign: "virgo",
          chain: "solana",
          kind: "native",
          tokenStandard: "SPL",
          address: "Ez4bst5qu5uqX3AntYWUdafw9XvtFeJ3gugytKKbSJso",
          decimals: 6,
          symbol: "VIRGO",
          name: "Virgo",
          isCanonicalOrigin: true,
          isOfficialRepresentation: true
        },
        {
          sign: "virgo",
          chain: "base",
          chainId: 8453,
          kind: "bridged",
          tokenStandard: "ERC20",
          address: "0xAcFd97106bbE5D931aC430Be76A8E362832D48f4",
          decimals: 6,
          symbol: "VIRGO",
          name: "Virgo",
          isCanonicalOrigin: false,
          isOfficialRepresentation: true,
          originChain: "solana",
          originAddress: "Ez4bst5qu5uqX3AntYWUdafw9XvtFeJ3gugytKKbSJso",
          bridge: {
            status: "official-bridged",
            protocol: "wormhole",
            sourceChain: "solana",
            destinationChain: "base",
            notes: "Official bridged Base representation deployed through Wormhole BridgeToken contracts."
          }
        }
      ]
    },
    {
      sign: "libra",
      displayName: "Libra",
      metadata: {
        element: "air",
        modality: "cardinal",
        rulingPlanet: "Venus",
        archetype: "The Arbiter",
        dateRange: "09-23 to 10-22",
        shortBio: "A cultural asset for relation, judgment, proportion, and civic balance."
      },
      native: {
        sign: "libra",
        chain: "solana",
        kind: "native",
        tokenStandard: "SPL",
        address: "7Zt2KUh5mkpEpPGcNcFy51aGkh9Ycb5ELcqRH1n2GmAe",
        decimals: 6,
        symbol: "LIBRA",
        name: "Libra",
        isCanonicalOrigin: true,
        isOfficialRepresentation: true
      },
      representations: [
        {
          sign: "libra",
          chain: "solana",
          kind: "native",
          tokenStandard: "SPL",
          address: "7Zt2KUh5mkpEpPGcNcFy51aGkh9Ycb5ELcqRH1n2GmAe",
          decimals: 6,
          symbol: "LIBRA",
          name: "Libra",
          isCanonicalOrigin: true,
          isOfficialRepresentation: true
        },
        {
          sign: "libra",
          chain: "base",
          chainId: 8453,
          kind: "bridged",
          tokenStandard: "ERC20",
          address: "0x4201eff5F419CD6EEDFb28fa240edeaFc9002204",
          decimals: 6,
          symbol: "LIBRA",
          name: "Libra",
          isCanonicalOrigin: false,
          isOfficialRepresentation: true,
          originChain: "solana",
          originAddress: "7Zt2KUh5mkpEpPGcNcFy51aGkh9Ycb5ELcqRH1n2GmAe",
          bridge: {
            status: "official-bridged",
            protocol: "wormhole",
            sourceChain: "solana",
            destinationChain: "base",
            notes: "Official bridged Base representation deployed through Wormhole BridgeToken contracts."
          }
        }
      ]
    },
    {
      sign: "scorpio",
      displayName: "Scorpio",
      metadata: {
        element: "water",
        modality: "fixed",
        rulingPlanet: "Mars",
        archetype: "The Custodian",
        dateRange: "10-23 to 11-21",
        shortBio: "A cultural asset for depth, transformation, secrecy, and resolve."
      },
      native: {
        sign: "scorpio",
        chain: "solana",
        kind: "native",
        tokenStandard: "SPL",
        address: "J4fQTRN13MKpXhVE74t99msKJLbrjegjEgLBnzEv2YH1",
        decimals: 6,
        symbol: "SCORPIO",
        name: "Scorpio",
        isCanonicalOrigin: true,
        isOfficialRepresentation: true
      },
      representations: [
        {
          sign: "scorpio",
          chain: "solana",
          kind: "native",
          tokenStandard: "SPL",
          address: "J4fQTRN13MKpXhVE74t99msKJLbrjegjEgLBnzEv2YH1",
          decimals: 6,
          symbol: "SCORPIO",
          name: "Scorpio",
          isCanonicalOrigin: true,
          isOfficialRepresentation: true
        },
        {
          sign: "scorpio",
          chain: "base",
          chainId: 8453,
          kind: "bridged",
          tokenStandard: "ERC20",
          address: "0x0057C9cB6D16C2ecA808788f14d0d0c367b26676",
          decimals: 6,
          symbol: "SCORPIO",
          name: "Scorpio",
          isCanonicalOrigin: false,
          isOfficialRepresentation: true,
          originChain: "solana",
          originAddress: "J4fQTRN13MKpXhVE74t99msKJLbrjegjEgLBnzEv2YH1",
          bridge: {
            status: "official-bridged",
            protocol: "wormhole",
            sourceChain: "solana",
            destinationChain: "base",
            notes: "Official bridged Base representation deployed through Wormhole BridgeToken contracts."
          }
        }
      ]
    },
    {
      sign: "sagittarius",
      displayName: "Sagittarius",
      metadata: {
        element: "fire",
        modality: "mutable",
        rulingPlanet: "Jupiter",
        archetype: "The Wayfinder",
        dateRange: "11-22 to 12-21",
        shortBio: "A cultural asset for doctrine, journey, horizon, and the search for meaning."
      },
      native: {
        sign: "sagittarius",
        chain: "solana",
        kind: "native",
        tokenStandard: "SPL",
        address: "8x17zMmVjJxqswjX4hNpxVPc7Tr5UabVJF3kv8TKq8Y3",
        decimals: 6,
        symbol: "SAGITTARIUS",
        name: "Sagittarius",
        isCanonicalOrigin: true,
        isOfficialRepresentation: true
      },
      representations: [
        {
          sign: "sagittarius",
          chain: "solana",
          kind: "native",
          tokenStandard: "SPL",
          address: "8x17zMmVjJxqswjX4hNpxVPc7Tr5UabVJF3kv8TKq8Y3",
          decimals: 6,
          symbol: "SAGITTARIUS",
          name: "Sagittarius",
          isCanonicalOrigin: true,
          isOfficialRepresentation: true
        },
        {
          sign: "sagittarius",
          chain: "base",
          chainId: 8453,
          kind: "bridged",
          tokenStandard: "ERC20",
          address: "0xD21fAb1EB5E11AC3C281F7cF8096eCC4683eEa9c",
          decimals: 6,
          symbol: "SAGITTARIUS",
          name: "Sagittarius",
          isCanonicalOrigin: false,
          isOfficialRepresentation: true,
          originChain: "solana",
          originAddress: "8x17zMmVjJxqswjX4hNpxVPc7Tr5UabVJF3kv8TKq8Y3",
          bridge: {
            status: "official-bridged",
            protocol: "wormhole",
            sourceChain: "solana",
            destinationChain: "base",
            notes: "Official bridged Base representation deployed through Wormhole BridgeToken contracts."
          }
        }
      ]
    },
    {
      sign: "capricorn",
      displayName: "Capricorn",
      metadata: {
        element: "earth",
        modality: "cardinal",
        rulingPlanet: "Saturn",
        archetype: "The Institution",
        dateRange: "12-22 to 01-19",
        shortBio: "A cultural asset for structure, time, ascent, and institutional memory."
      },
      native: {
        sign: "capricorn",
        chain: "solana",
        kind: "native",
        tokenStandard: "SPL",
        address: "3C2SN1FjzE9MiLFFVRp7Jhkp8Gjwpk29S2TCSJ2jkHn2",
        decimals: 6,
        symbol: "CAPRICORN",
        name: "Capricorn",
        isCanonicalOrigin: true,
        isOfficialRepresentation: true
      },
      representations: [
        {
          sign: "capricorn",
          chain: "solana",
          kind: "native",
          tokenStandard: "SPL",
          address: "3C2SN1FjzE9MiLFFVRp7Jhkp8Gjwpk29S2TCSJ2jkHn2",
          decimals: 6,
          symbol: "CAPRICORN",
          name: "Capricorn",
          isCanonicalOrigin: true,
          isOfficialRepresentation: true
        },
        {
          sign: "capricorn",
          chain: "base",
          chainId: 8453,
          kind: "bridged",
          tokenStandard: "ERC20",
          address: "0xbFB102C18FDf49f2ffCB9B3aF4522f7DC9f51018",
          decimals: 6,
          symbol: "CAPRICORN",
          name: "Capricorn",
          isCanonicalOrigin: false,
          isOfficialRepresentation: true,
          originChain: "solana",
          originAddress: "3C2SN1FjzE9MiLFFVRp7Jhkp8Gjwpk29S2TCSJ2jkHn2",
          bridge: {
            status: "official-bridged",
            protocol: "wormhole",
            sourceChain: "solana",
            destinationChain: "base",
            notes: "Official bridged Base representation deployed through Wormhole BridgeToken contracts."
          }
        }
      ]
    },
    {
      sign: "aquarius",
      displayName: "Aquarius",
      metadata: {
        element: "air",
        modality: "fixed",
        rulingPlanet: "Saturn",
        archetype: "The Architect",
        dateRange: "01-20 to 02-18",
        shortBio: "A cultural asset for systems, invention, collective identity, and distance."
      },
      native: {
        sign: "aquarius",
        chain: "solana",
        kind: "native",
        tokenStandard: "SPL",
        address: "C49Ut3om3QFTDrMZ5Cr8VcTKPpHDcQ2Fv8mmuJHHigDt",
        decimals: 6,
        symbol: "AQUARIUS",
        name: "Aquarius",
        isCanonicalOrigin: true,
        isOfficialRepresentation: true
      },
      representations: [
        {
          sign: "aquarius",
          chain: "solana",
          kind: "native",
          tokenStandard: "SPL",
          address: "C49Ut3om3QFTDrMZ5Cr8VcTKPpHDcQ2Fv8mmuJHHigDt",
          decimals: 6,
          symbol: "AQUARIUS",
          name: "Aquarius",
          isCanonicalOrigin: true,
          isOfficialRepresentation: true
        },
        {
          sign: "aquarius",
          chain: "base",
          chainId: 8453,
          kind: "bridged",
          tokenStandard: "ERC20",
          address: "0xccA7CD4F96336Fd26eF6c5F579eaC651bAC5535F",
          decimals: 6,
          symbol: "AQUARIUS",
          name: "Aquarius",
          isCanonicalOrigin: false,
          isOfficialRepresentation: true,
          originChain: "solana",
          originAddress: "C49Ut3om3QFTDrMZ5Cr8VcTKPpHDcQ2Fv8mmuJHHigDt",
          bridge: {
            status: "official-bridged",
            protocol: "wormhole",
            sourceChain: "solana",
            destinationChain: "base",
            notes: "Official bridged Base representation deployed through Wormhole BridgeToken contracts."
          }
        }
      ]
    },
    {
      sign: "pisces",
      displayName: "Pisces",
      metadata: {
        element: "water",
        modality: "mutable",
        rulingPlanet: "Jupiter",
        archetype: "The Mystic",
        dateRange: "02-19 to 03-20",
        shortBio: "A cultural asset for image, faith, continuity, and symbolic dissolution."
      },
      native: {
        sign: "pisces",
        chain: "solana",
        kind: "native",
        tokenStandard: "SPL",
        address: "3JsSsmGzjWDNe9XCw2L9vznC5JU9wSqQeB6ns5pAkPeE",
        decimals: 6,
        symbol: "PISCES",
        name: "Pisces",
        isCanonicalOrigin: true,
        isOfficialRepresentation: true
      },
      representations: [
        {
          sign: "pisces",
          chain: "solana",
          kind: "native",
          tokenStandard: "SPL",
          address: "3JsSsmGzjWDNe9XCw2L9vznC5JU9wSqQeB6ns5pAkPeE",
          decimals: 6,
          symbol: "PISCES",
          name: "Pisces",
          isCanonicalOrigin: true,
          isOfficialRepresentation: true
        },
        {
          sign: "pisces",
          chain: "base",
          chainId: 8453,
          kind: "bridged",
          tokenStandard: "ERC20",
          address: "0x43fA1855a89b7A3e07426Fa7a1B44b4187d29Daf",
          decimals: 6,
          symbol: "PISCES",
          name: "Pisces",
          isCanonicalOrigin: false,
          isOfficialRepresentation: true,
          originChain: "solana",
          originAddress: "3JsSsmGzjWDNe9XCw2L9vznC5JU9wSqQeB6ns5pAkPeE",
          bridge: {
            status: "official-bridged",
            protocol: "wormhole",
            sourceChain: "solana",
            destinationChain: "base",
            notes: "Official bridged Base representation deployed through Wormhole BridgeToken contracts."
          }
        }
      ]
    }
  ]
};

// ../../public/__cursor/assets/data/zodiac-cup.v1.json
var zodiac_cup_v1_default = {
  schema: "zodiacs.zodiac-cup.v1",
  firstOfficialMonth: "2027-01",
  signs: ["aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces"],
  scoredTo: "2026-12-30",
  month: "2026-12",
  opening: [29184133523200316e-21, 32516404594118555e-21, 6044610009771116e-20, 3111630909397079e-20, 28438942657902648e-21, 28478128032040953e-21, 425033831889262e-19, 3054915158852679e-20, 2898409884237571e-20, 28588246829330722e-21, 4708527702723776e-20, 28672526288701468e-21],
  crowd: { readAt: "2027-01-01T06:29:23.992Z", holders: [2409, 2550, 3331, 2468, 2794, 2424, 6637, 2948, 2843, 2941, 2788, 2318], supply: [999596263, 999949736, 999823945, 999916356, 999790603, 999901140, 999716463, 999990829, 999518717, 999981264, 999986134, 999915659] },
  days: [
    { date: "2026-12-01", closes: [3888551069022475e-20, 3993403296803459e-20, 7364818336630701e-20, 38821135460642405e-21, 36367083736292544e-21, 36763556638104927e-21, 5217059856987441e-20, 3839485434382668e-20, 3651585229518764e-20, 3751550894517113e-20, 58209583664134796e-21, 3639770022982766e-20], points: [12, 3, 1, 5, 9, 10, 2, 6, 7, 11, 4, 8] },
    { date: "2026-12-02", closes: [3850723578609475e-20, 40120294099211105e-21, 7268316945349526e-20, 379012646172449e-19, 36367083736292544e-21, 36763556638104927e-21, 5058886056048532e-20, 3839485434382668e-20, 36422551673069326e-21, 36986993131262146e-21, 58209583664134796e-21, 3639770022982766e-20], points: [5, 12, 4, 2, 9, 9, 1, 9, 6, 3, 9, 9] },
    { date: "2026-12-03", closes: [344495916938962e-19, 3650273474501667e-20, 6719998407385095e-20, 38151027771169554e-21, 320933351335532e-19, 3276019003630209e-20, 4953805132489615e-20, 3699986875103931e-20, 33741170936666766e-21, 34153612962373936e-21, 58209583664134796e-21, 3418371328890493e-20], points: [3, 4, 6, 12, 1, 2, 10, 9, 7, 5, 11, 8] },
    { date: "2026-12-04", closes: [30477377235391585e-21, 32449338824838385e-21, 5402704337322431e-20, 38151027771169554e-21, 2859304884953243e-20, 31302109137886695e-21, 41733537703530066e-21, 29396212386726964e-21, 26861847390990896e-21, 2848738663067633e-20, 4613980420986926e-20, 27481934539164736e-21], points: [8, 9, 5, 12, 10, 11, 7, 2, 3, 6, 1, 4] },
    { date: "2026-12-05", closes: [29610672566308472e-21, 32110660537386685e-21, 4618920598072919e-20, 3119774479752007e-20, 27913580219539558e-21, 27460700527552885e-21, 40207294992109085e-21, 29324936978785178e-21, 26774712759607054e-21, 27898584881608348e-21, 4504777542507302e-20, 2733531059337805e-20], points: [5, 9, 2, 1, 6, 3, 4, 12, 11, 8, 7, 10] },
    { date: "2026-12-06", closes: [3248597843421675e-20, 3252382759673498e-20, 5434682165977978e-20, 31798060823163444e-21, 30218150667205455e-21, 3038618785623976e-20, 44001368307322426e-21, 29324936978785178e-21, 27631455914261822e-21, 311417973656545e-19, 4953308887296052e-20, 2785159535057523e-20], points: [8, 2, 12, 4, 6, 10, 7, 1, 5, 11, 9, 3] },
    { date: "2026-12-07", closes: [3248597843421675e-20, 3353587736368771e-20, 54693909343743235e-21, 33735229672891045e-21, 29702639957169957e-21, 2966094768496491e-20, 42341234575246306e-21, 3169133801638143e-20, 28169179093696156e-21, 30778454515392976e-21, 50520748415222595e-21, 28806818680401942e-21], points: [5, 9, 6, 11, 3, 2, 1, 12, 7, 4, 8, 10] },
    { date: "2026-12-08", closes: [3141518094832327e-20, 33489465907638035e-21, 5220460556447797e-20, 32898592468571174e-21, 30063424010035555e-21, 30411286623876455e-21, 4239347503148934e-20, 3128956125981247e-20, 3067253654911726e-20, 29947420305380635e-21, 50156038082277266e-21, 29293153176326263e-21], points: [2, 7, 1, 4, 9, 11, 8, 5, 12, 3, 6, 10] },
    { date: "2026-12-09", closes: [3212319149104638e-20, 34237945282869745e-21, 5265948294202763e-20, 335284714030048e-19, 3073981687137331e-20, 3106688905683526e-20, 432732802242451e-19, 3196405915303039e-20, 31386722036550274e-21, 3053743595482625e-20, 5062271173640568e-20, 3015569915513469e-20], points: [10, 8, 1, 3, 9, 7, 5, 6, 11, 4, 2, 12] },
    { date: "2026-12-10", closes: [3212319149104638e-20, 34237945282869745e-21, 5128174704247118e-20, 3245402077361201e-20, 29586509094775916e-21, 30857935605437606e-21, 3958726671341307e-20, 3094180815985473e-20, 31163706091183054e-21, 29237009825638073e-21, 48529408697622724e-21, 3015569915513469e-20], points: [11, 11, 7, 5, 4, 9, 1, 6, 8, 2, 3, 11] },
    { date: "2026-12-11", closes: [2999129972025297e-20, 317092755496198e-19, 4905491632361715e-20, 3126109595964596e-20, 28827000866085924e-21, 28922661322308657e-21, 38640805312529535e-21, 29726724068250666e-21, 2903649254269546e-20, 28176466502594457e-21, 4176087250651788e-20, 2775270842849328e-20], points: [5, 3, 7, 9, 11, 6, 12, 8, 4, 10, 1, 2] },
    { date: "2026-12-12", closes: [30493987369995007e-21, 3184645776316863e-20, 4996765562656689e-20, 3126109595964596e-20, 2891483347693996e-20, 29060042080442832e-21, 38640805312529535e-21, 29768447235120937e-21, 29191623255664874e-21, 2821654668410324e-20, 4176087250651788e-20, 2775270842849328e-20], points: [11, 8, 12, 2.5, 7, 9, 2.5, 5, 10, 6, 2.5, 2.5] },
    { date: "2026-12-13", closes: [30493987369995007e-21, 3184645776316863e-20, 4996765562656689e-20, 3126109595964596e-20, 29437668976985545e-21, 29060042080442832e-21, 3942248062468856e-20, 30132374723809825e-21, 28958427497423935e-21, 28441836057442455e-21, 40068440161066846e-21, 28252221999902998e-21], points: [5, 5, 5, 5, 11, 5, 12, 9, 2, 8, 1, 10] },
    { date: "2026-12-14", closes: [30493987369995007e-21, 3184645776316863e-20, 4996765562656689e-20, 3126109595964596e-20, 2921300749182159e-20, 28639717711774572e-21, 384889727175482e-19, 2976736596555232e-20, 28850789068851983e-21, 28292008380554686e-21, 40068440161066846e-21, 28252221999902998e-21], points: [9.5, 9.5, 9.5, 9.5, 4, 2, 1, 3, 6, 5, 9.5, 9.5] },
    { date: "2026-12-15", closes: [2896138169206425e-20, 3082758608635852e-20, 4853802036491667e-20, 30259679077493828e-21, 2871494544777001e-20, 28677591242785674e-21, 37632283338148626e-21, 29326006206500788e-21, 28850789068851983e-21, 2765361854290893e-20, 3833408268106558e-20, 27395026434242722e-21], points: [1, 4, 6, 3, 9, 12, 8, 10, 11, 7, 2, 5] },
    { date: "2026-12-16", closes: [28147749168749172e-21, 29798114834116298e-21, 4653942171628612e-20, 29431942081705818e-21, 27620402356643666e-21, 27411807155916072e-21, 3631968341212341e-20, 2821349031032558e-20, 26974567602532944e-21, 26672528782806697e-21, 3657716930517179e-20, 26168968272693877e-21], points: [11, 10, 5, 12, 6, 4, 9, 7, 1, 8, 2, 3] },
    { date: "2026-12-17", closes: [29590608263788272e-21, 31243027066960725e-21, 4653942171628612e-20, 295743016423586e-19, 2583316263106006e-20, 27557714985235917e-21, 3868094285805093e-20, 29083558039569495e-21, 2686773907554581e-20, 28374692004910815e-21, 5134557907245611e-20, 26087477810578083e-21], points: [9, 8, 4, 5, 1, 6, 11, 7, 2, 10, 12, 3] },
    { date: "2026-12-18", closes: [28867673069828015e-21, 31243027066960725e-21, 50324541641436504e-21, 28975922269770952e-21, 24878815199413427e-21, 26821823214218123e-21, 3872216587200215e-20, 29083558039569495e-21, 2655227135494449e-20, 27317898305509296e-21, 5099231468245644e-20, 26087477810578083e-21], points: [4, 9, 12, 5, 2, 3, 11, 9, 6, 1, 7, 9] },
    { date: "2026-12-19", closes: [3122915732065757e-20, 3208897020155332e-20, 54677586334786094e-21, 3084641541309788e-20, 26810783838363122e-21, 27787108601954066e-21, 33560284100283186e-21, 2686952348648219e-20, 27324045247327184e-21, 28439018978881136e-21, 5314860143799073e-20, 2614786475390567e-20], points: [11, 4, 12, 9, 10, 6, 1, 2, 5, 7, 8, 3] },
    { date: "2026-12-20", closes: [3124072939674443e-20, 3208897020155332e-20, 5506417315247871e-20, 3073819529797203e-20, 26784728385115748e-21, 27659147200678818e-21, 3320936213929277e-20, 2711585382272599e-20, 2716329059707309e-20, 28545383282090587e-21, 4312657895530801e-20, 2640740247136118e-20], points: [8, 7, 10, 5, 6, 4, 2, 11, 3, 9, 1, 12] },
    { date: "2026-12-21", closes: [3124072939674443e-20, 30717217759188554e-21, 5506417315247871e-20, 3073819529797203e-20, 25832146214032875e-21, 27015299633855188e-21, 3241334541763953e-20, 26053153207805088e-21, 2716329059707309e-20, 2825040065129204e-20, 4312657895530801e-20, 2640740247136118e-20], points: [9.5, 1, 9.5, 9.5, 3, 5, 4, 2, 9.5, 6, 9.5, 9.5] },
    { date: "2026-12-22", closes: [30124383746450274e-21, 33256301531704704e-21, 5835081279797644e-20, 3073324825882132e-20, 2587846706885102e-20, 28976699356323224e-21, 32669802035566e-18, 28322815569845742e-21, 2631386147387611e-20, 28450354647129874e-21, 4104974275827767e-20, 27851430478396132e-21], points: [2, 11, 9, 4, 5, 10, 7, 12, 3, 6, 1, 8] },
    { date: "2026-12-23", closes: [32528312736971374e-21, 3261794607649841e-20, 59038875299491714e-21, 32191829754633415e-21, 26701516671141564e-21, 2795560232441832e-20, 3365970584543699e-20, 27545155278037012e-21, 2631386147387611e-20, 30021552277691023e-21, 4339374531575186e-20, 26664022562745984e-21], points: [12, 4, 6, 9, 8, 2, 7, 3, 5, 10, 11, 1] },
    { date: "2026-12-24", closes: [3423345111096207e-20, 3538756954564183e-20, 6131158005639481e-20, 3458065823371376e-20, 29655018688588325e-21, 29727207713224837e-21, 3590478519574227e-20, 29455806840291944e-21, 28641296280778465e-21, 3219657643863014e-20, 4339374531575186e-20, 2846460883638472e-20], points: [3, 10, 2, 9, 12, 4, 5, 7, 11, 8, 1, 6] },
    { date: "2026-12-25", closes: [3423345111096207e-20, 3542165758845612e-20, 6056507742166158e-20, 3458742957719712e-20, 29731217060338854e-21, 3044170586044157e-20, 3543211354148569e-20, 2987217061935709e-20, 28758722901154703e-21, 3219657643863014e-20, 4382271345654564e-20, 29379090090864044e-21], points: [3.5, 6, 2, 5, 7, 11, 1, 10, 8, 3.5, 9, 12] },
    { date: "2026-12-26", closes: [3325777762985836e-20, 3463645444095445e-20, 59837103759340566e-21, 339888652237805e-19, 29141337086557988e-21, 29483892656543483e-21, 3485335056454187e-20, 28940695412983106e-21, 28853169138802932e-21, 3201506324732081e-20, 4320499888258461e-20, 28121082793220017e-21], points: [4, 5, 10, 7, 6, 2, 8, 3, 12, 11, 9, 1] },
    { date: "2026-12-27", closes: [3380933406446936e-20, 3463645444095445e-20, 6120033750644808e-20, 3438306186846643e-20, 2953967387952934e-20, 29797322235827556e-21, 3477957597142948e-20, 28940695412983106e-21, 27977372708191858e-21, 3295104727903511e-20, 4320499888258461e-20, 28377378769668156e-21], points: [10, 4, 11, 8, 9, 7, 2, 4, 1, 12, 4, 6] },
    { date: "2026-12-28", closes: [3380933406446936e-20, 3463645444095445e-20, 59641305168939855e-21, 3438306186846643e-20, 28931847314761338e-21, 29797322235827556e-21, 341219526074569e-19, 28940695412983106e-21, 2754482938987558e-20, 32160754028310646e-21, 4123517276096421e-20, 28377378769668156e-21], points: [9.5, 9.5, 2, 9.5, 4, 9.5, 5, 9.5, 6, 3, 1, 9.5] },
    { date: "2026-12-29", closes: [3246908249290527e-20, 3317510155243504e-20, 5913305019612813e-20, 3232239790307927e-20, 28259064464476775e-21, 28452591458505993e-21, 33631562603774166e-21, 27635535730361696e-21, 2722513900453688e-20, 3162158495183668e-20, 4066932857431323e-20, 26830198858387404e-21], points: [6, 5, 12, 1, 7, 3, 9, 4, 11, 8, 10, 2] },
    { date: "2026-12-30", closes: [3179584005242222e-20, 3288498731793647e-20, 608401802247723e-19, 32183909448368197e-21, 28259064464476775e-21, 283054543794578e-19, 3310915626707636e-20, 27635535730361696e-21, 26793716960247928e-21, 3088172729335935e-20, 4066932857431323e-20, 26830198858387404e-21], points: [2, 5, 12, 7, 9.5, 6, 4, 9.5, 3, 1, 9.5, 9.5] }
  ],
  past: [
    { month: "2026-07", winner: "aries", totals: [217.5, 192.5, 198, 189.5, 211, 201, 213.5, 200.5, 205.5, 186.5, 214, 188.5] },
    { month: "2026-08", winner: "gemini", totals: [197, 201.5, 220, 203, 198, 203, 203.5, 191.5, 199.5, 193, 208.5, 199.5] },
    { month: "2026-09", winner: "gemini", totals: [201, 193, 212, 209, 199, 192, 194.5, 192, 184, 186, 189, 188.5] },
    { month: "2026-10", winner: "gemini", totals: [199, 200.5, 249, 205.5, 199.5, 203.5, 189.5, 188, 204, 176.5, 203.5, 199.5] },
    { month: "2026-11", winner: "aquarius", totals: [180, 205.5, 180, 189.5, 187.5, 196, 203.5, 204, 197.5, 194.5, 208, 194] }
  ]
};

// ../../src/astrofolio-cards.mjs
var card = (sign, numeral, dates, pride, story, quote, by, star, from = null) => Object.freeze({ sign, numeral, dates, pride, story, quote, by, star: Object.freeze(star), from });
var ASTROFOLIO_CARDS = Object.freeze([
  card(
    "aries",
    "I",
    "21 March to 19 April",
    "Gave away its own gold.",
    "This is the ram with the golden fleece. It carried Phrixus out of danger, took off the fleece, left it to him as a gift and went up to the stars without it. That is why, the old star books say, its stars look dim.",
    "Midway he treads the mighty heavens",
    "Aratus, Phaenomena 225",
    { name: "Hamal", away: "66 light-years" },
    "Hyginus, Astronomica 2.20"
  ),
  card(
    "taurus",
    "II",
    "20 April to 20 May",
    "Look once and you know him.",
    "Most constellations ask for some imagination. The Bull has a face you can find, with an orange star for an eye. Ovid says he is the bull who carried Europa over the sea, and a whole continent still has her name.",
    "Very lifelike are his signs; so clear defined his head",
    "Aratus, Phaenomena 167",
    { name: "Aldebaran", away: "67 light-years" },
    "Ovid, Fasti 5.603"
  ),
  card(
    "gemini",
    "III",
    "21 May to 20 June",
    "Would not take heaven without his brother.",
    "Castor was killed and Pollux was carried up to live with the gods. He would not have it while his brother was dead. So Zeus let them share: one day among the gods, the next among us, both of them, always together.",
    "Pollux refused to accept immortality while his brother Castor was dead",
    "Apollodorus, Library 3.11.2",
    { name: "Pollux", away: "34 light-years" }
  ),
  card(
    "cancer",
    "IV",
    "21 June to 22 July",
    "Took on Hercules. It was a crab.",
    "Hercules was fighting the Hydra, a monster that grew two heads for each one he smashed. In the middle of it a crab came to help the Hydra, walked up to Hercules and bit him on the foot. It did not win. It went anyway.",
    "A huge crab also came to the help of the hydra by biting his foot.",
    "Apollodorus, Library 2.5.2",
    { name: "Praesepe", away: "about 600 light-years" }
  ),
  card(
    "leo",
    "V",
    "23 July to 22 August",
    "No weapon could mark him.",
    "Hercules shot the Lion of Nemea and saw the arrow do nothing. He had to block one door of its cave, walk in through the other and hold on with his bare arms. Its skin was the prize he had been sent for. Nothing could get through it.",
    "There is the Sun\u2019s hottest summer path.",
    "Aratus, Phaenomena 147",
    { name: "Regulus", away: "79 light-years" },
    "Apollodorus, Library 2.5.1"
  ),
  card(
    "virgo",
    "VI",
    "23 August to 22 September",
    "Justice, when she still lived among us.",
    "In the first age, this poem says, she lived on earth, met people face to face and urged them to be fair. Each age was worse, and she came less often. When men forged the first swords she left for the sky, where you can still see her.",
    "mingling with them took her seat, immortal though she was",
    "Aratus, Phaenomena 96",
    { name: "Spica", away: "about 250 light-years" }
  ),
  card(
    "libra",
    "VII",
    "23 September to 22 October",
    "Day and night, weighed equal.",
    "Eleven of the twelve are creatures or people. Libra is a pair of scales. When the sun reached it, Virgil told the farmers, the light and the dark weighed the same, and it was time to sow the barley.",
    "the Balance makes the hours of daytime and sleep equal",
    "Virgil, Georgics 1.208",
    { name: "Zubeneschamali", away: "about 190 light-years" }
  ),
  card(
    "scorpio",
    "VIII",
    "23 October to 21 November",
    "Orion is still running from it.",
    "Orion was a mighty hunter, and he laid hands on the goddess Artemis. She sent a scorpion, and the scorpion won. Look up and it is still going on: when the Scorpion rises in the east, Orion goes down in the west.",
    "at the rising of the Scorpion in the East Orion flees at the Western verge",
    "Aratus, Phaenomena 634",
    { name: "Antares", away: "about 550 light-years" }
  ),
  card(
    "sagittarius",
    "IX",
    "22 November to 21 December",
    "The bow is always drawn.",
    "The Archer stands right behind the Scorpion with his bow pulled back, and he has never let go. A poet described him that way more than 2,200 years ago. The same stars still make the same bow, and it still points the same way.",
    "his great Bow does the Bowman draw close by the Scorpion\u2019s sting",
    "Aratus, Phaenomena 300",
    { name: "Kaus Australis", away: "about 140 light-years" }
  ),
  card(
    "capricorn",
    "X",
    "22 December to 19 January",
    "Where the sun turns back.",
    "In the north, the autumn sun sinks lower every day. At Capricorn it stops, turns round and starts to climb. Sailors were warned to stay ashore, because this was the hardest month of the year. It is also the month the light comes back.",
    "further down, where the mighty Sun turns",
    "Aratus, Phaenomena 282",
    { name: "Deneb Algedi", away: "39 light-years" }
  ),
  card(
    "aquarius",
    "XI",
    "20 January to 18 February",
    "Pours for the gods.",
    "Homer says the gods saw Ganymede, a prince of Troy, and took him up to live with them and fill the cup of Zeus. Ovid found him again in these stars, showing himself down to the waist, with the water still running.",
    "pours a stream of water mixed with nectar",
    "Ovid, Fasti 2.145",
    { name: "Sadalsuud", away: "about 540 light-years" },
    "Homer, Iliad 20.232"
  ),
  card(
    "pisces",
    "XII",
    "19 February to 20 March",
    "Carried Love to safety.",
    "The goddess of love was running from a monster with her child in her arms. She reached the Euphrates and jumped. Two fish took them on their backs, and were given the stars for it. A cord still ties them together at the tail.",
    "knit by a single beautiful and great star",
    "Aratus, Phaenomena 239",
    { name: "Alrescha", away: "about 150 light-years" },
    "Ovid, Fasti 2.458"
  )
]);

// ../../scripts/zodiac-cup-lib.mjs
var CUP_SCHEMA = "zodiacs.zodiac-cup.v1";
var CUP_SIGNS = Object.freeze([
  "aries",
  "taurus",
  "gemini",
  "cancer",
  "leo",
  "virgo",
  "libra",
  "scorpio",
  "sagittarius",
  "capricorn",
  "aquarius",
  "pisces"
]);
var POINTS_PER_DAY = 78;
var DAY_MS = 864e5;
var DAY = /^\d{4}-\d{2}-\d{2}$/u;
var MONTH = /^\d{4}-\d{2}$/u;
var utcDay = (time) => new Date(time).toISOString().slice(0, 10);
var dayAfter = (day2) => utcDay(Date.parse(day2) + DAY_MS);
var dayBefore = (day2) => utcDay(Date.parse(day2) - DAY_MS);
var monthOf = (day2) => day2.slice(0, 7);
var daysInMonth = (month) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
var isDay = (day2) => DAY.test(day2 ?? "") && Number.isFinite(Date.parse(day2)) && utcDay(Date.parse(day2)) === day2;
var isPrice = (price2) => Number.isFinite(price2) && price2 > 0;
var same = (left, right) => left.length === right.length && left.every((value, i) => value === right[i]);
function scoreDay(before, after) {
  const moves = after.map((close2, i) => close2 / before[i] - 1);
  return moves.map((move) => {
    const ahead = moves.filter((other) => other > move + 1e-9).length;
    const level = moves.filter((other) => Math.abs(other - move) <= 1e-9).length;
    return 12 - ahead - (level - 1) / 2;
  });
}
function totalsOf(rows) {
  return CUP_SIGNS.map((_, i) => rows.reduce((sum, points) => sum + points[i], 0));
}
var placeOn = (points, i) => 1 + points.filter((other) => other > points[i]).length;
function standings(rows) {
  const totals = totalsOf(rows);
  const taken = CUP_SIGNS.map((_, i) => {
    const count = Array(CUP_SIGNS.length).fill(0);
    for (const points of rows) count[placeOn(points, i) - 1] += 1;
    return count;
  });
  const last = rows.at(-1) ?? [];
  return CUP_SIGNS.map((_, i) => i).sort((a, b) => {
    if (totals[a] !== totals[b]) return totals[b] - totals[a];
    for (let k = 0; k < CUP_SIGNS.length; k += 1) {
      if (taken[a][k] !== taken[b][k]) return taken[b][k] - taken[a][k];
    }
    return (last[b] ?? 0) - (last[a] ?? 0) || a - b;
  });
}
var isFinal = (cup2) => cup2.days.length === daysInMonth(cup2.month);
function crown(month, days) {
  const rows = days.map((day2) => day2.points);
  return { month, winner: CUP_SIGNS[standings(rows)[0]], totals: totalsOf(rows) };
}
function cupProblems(cup2) {
  if (!cup2 || typeof cup2 !== "object" || cup2.schema !== CUP_SCHEMA) return ["it is not a Zodiac Cup v1 record"];
  const problems = [];
  if (!Array.isArray(cup2.signs) || !same(cup2.signs, CUP_SIGNS)) problems.push("the signs are not the twelve in zodiac order");
  if (!MONTH.test(cup2.month ?? "")) problems.push("the month is not readable");
  if (!MONTH.test(cup2.firstOfficialMonth ?? "")) problems.push("the first official month is not readable");
  if (!isDay(cup2.scoredTo)) problems.push("the last scored day is not readable");
  if (!Array.isArray(cup2.opening) || cup2.opening.length !== 12 || !cup2.opening.every(isPrice)) problems.push("the opening prices are not readable");
  if (!Array.isArray(cup2.days) || !cup2.days.length || !Array.isArray(cup2.past)) problems.push("there are no scored days");
  if (problems.length) return problems;
  let before = cup2.opening;
  let date = `${cup2.month}-01`;
  for (const day2 of cup2.days) {
    if (day2?.date !== date) return [`${date} is missing or out of order`];
    if (!Array.isArray(day2.closes) || day2.closes.length !== 12 || !day2.closes.every(isPrice)) return [`${date} has an unreadable price`];
    if (!Array.isArray(day2.points) || !same(day2.points, scoreDay(before, day2.closes))) return [`the points for ${date} do not follow from its prices`];
    before = day2.closes;
    date = dayAfter(date);
  }
  if (cup2.scoredTo !== dayBefore(date) || monthOf(cup2.scoredTo) !== cup2.month) return ["the last scored day does not match the days in the table"];
  let month = null;
  for (const past of cup2.past) {
    if (!MONTH.test(past?.month ?? "") || month && past.month !== monthOf(dayAfter(`${month}-${daysInMonth(month)}`))) return [`the month after ${month ?? "the start"} is missing or out of order`];
    month = past.month;
    if (!Array.isArray(past.totals) || past.totals.length !== 12 || past.totals.reduce((a, b) => a + b, 0) !== POINTS_PER_DAY * daysInMonth(month)) return [`the points for ${month} do not add up`];
    if (!CUP_SIGNS.includes(past.winner) || past.totals[CUP_SIGNS.indexOf(past.winner)] !== Math.max(...past.totals)) return [`the winner of ${month} did not have the most points`];
  }
  const expected = isFinal(cup2) ? cup2.month : monthOf(dayBefore(`${cup2.month}-01`));
  if (month && month !== expected) return [`the newest finished month is ${month}, not ${expected}`];
  if (isFinal(cup2) && JSON.stringify(cup2.past.at(-1)) !== JSON.stringify(crown(cup2.month, cup2.days))) return [`${cup2.month} was crowned wrongly`];
  return [];
}

// ../../src/zodiac-cup/record.mjs
var monthName = (month) => (/* @__PURE__ */ new Date(`${month}-01`)).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
var moveMonth = (month, by) => {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7);
};
function cupYear(month) {
  const july = moveMonth(month, -((Number(month.slice(5)) + 5) % 12));
  return Array.from({ length: 12 }, (_, k) => moveMonth(july, k));
}
function crowdOf(cup2) {
  const { readAt, holders, supply } = cup2.crowd ?? {};
  const whole = [holders, supply].every((list) => Array.isArray(list) && list.length === 12 && list.every((n) => Number.isInteger(n) && n > 0)) && Number.isFinite(Date.parse(readAt));
  return whole ? { readAt, holders, supply, all: holders.reduce((sum, n) => sum + n, 0) } : null;
}
function readCup(cup2) {
  if (cupProblems(cup2).length || !cup2.past.length) return null;
  const daily = cup2.days.map((day2) => day2.points);
  const past = cup2.past.map(({ month, winner, totals }) => {
    const [first, second] = [...totals].sort((a, b) => b - a);
    return { ym: month, month: monthName(month), winner, by: first - second };
  });
  const days = daysInMonth(cup2.month);
  const held = past.at(-1);
  const engraved = cupYear(held.ym);
  return {
    ym: cup2.month,
    month: monthName(cup2.month),
    nextMonth: monthName(monthOf(dayAfter(`${cup2.month}-${days}`))),
    days,
    daily,
    scoredTo: cup2.scoredTo,
    final: isFinal(cup2),
    order: standings(daily),
    total: totalsOf(daily),
    closes: cup2.days.at(-1)?.closes ?? cup2.opening,
    crowd: crowdOf(cup2),
    past,
    marks: past.filter((entry) => engraved.includes(entry.ym)).map((entry) => entry.winner).reverse(),
    year: cupYear(cup2.month).map((ym) => ({ ym, month: monthName(ym) })),
    official: { ym: cup2.firstOfficialMonth, name: `${monthName(cup2.firstOfficialMonth)} ${cup2.firstOfficialMonth.slice(0, 4)}` },
    start: past[0].month
  };
}
var formatPoints = (value) => (Math.round(value * 2) / 2).toLocaleString("en-US");
var formatCount = (value) => Math.round(value).toLocaleString("en-US");

// ../../src/zodiac-cup/signs.mjs
var HUES = [
  "#DE8E79",
  "#B9D4BE",
  "#B29DD0",
  "#B6D4E4",
  "#E0A9B4",
  "#B7D9B0",
  "#D3A9DE",
  "#B9DCE8",
  "#E0B080",
  "#C0DEA8",
  "#AE8FC9",
  "#A9D4C4"
];
var SIGNS = Object.freeze(CUP_SIGNS.map((slug, i) => Object.freeze({
  i,
  slug,
  name: slug[0].toUpperCase() + slug.slice(1),
  hue: HUES[i]
})));

// ../../src/zodiac-cup/glyphs.json
var glyphs_default = {
  aries: "M47.54 86.46C46.55 85.75 46.58 85.98 46.45 76.83C46.19 57.18 45.72 51.19 43.86 43.81C41.40 33.99 36.08 24.76 30.89 21.32C25.37 17.65 17.55 18.86 15.03 23.78C13.13 27.48 13.56 34.14 16.06 39.79C17.12 42.18 16.95 42.68 14.85 43.40C14.51 43.52 13.97 43.78 13.65 43.98C12.41 44.74 11.89 44.53 11.09 42.94C9.81 40.41 8.69 36.37 8.31 32.91C8.25 32.35 8.16 31.48 8.10 30.98C7.46 25.09 9.95 19.29 14.54 16.00C17.21 14.08 22.42 12.75 24.99 13.32C25.38 13.40 26.20 13.57 26.80 13.68C32.50 14.77 37.87 18.60 41.61 24.25C44.36 28.39 46.80 33.70 48.14 38.43C48.67 40.31 49.10 40.97 49.81 40.97C50.32 40.97 50.62 40.52 51.42 38.56C55.99 27.34 57.83 24.05 61.82 20.02C65.89 15.90 69.63 14.09 75.60 13.33C79.99 12.78 85.54 15.14 88.47 18.80C90.72 21.61 91.41 23.55 91.90 28.46C92.20 31.44 91.22 36.98 89.65 41.17C88.41 44.49 87.85 44.98 86.40 44.03C86.05 43.81 85.36 43.48 84.87 43.30C82.95 42.61 82.83 42.15 83.93 39.75C85.44 36.48 85.95 34.03 85.96 30.01C85.97 26.69 85.81 25.82 84.84 23.93C81.36 17.16 70.89 17.70 65.12 24.94C60.03 31.34 56.17 40.76 54.77 50.19C54.13 54.45 54.04 55.99 53.99 63.34C53.95 69.06 53.92 70.11 53.78 70.53C53.64 70.97 53.63 71.86 53.67 78.04C53.73 86.19 53.76 85.86 52.79 86.56C52.20 86.98 48.15 86.91 47.54 86.46Z",
  taurus: "M47.12 88.56C46.81 88.48 45.96 88.33 45.22 88.21C35.53 86.70 27.22 79.68 24.02 70.28C19.87 58.08 24.24 46.32 35.95 38.22C37.38 37.23 37.38 37.25 36.02 36.07C34.44 34.69 34.36 34.62 33.45 33.57C31.36 31.19 29.54 28.41 27.26 24.12C25.47 20.75 24.75 19.71 23.48 18.61C21.16 16.59 18.33 17.17 14.78 20.37C13.43 21.58 12.52 21.91 10.51 21.90C8.56 21.89 8.00 21.64 8.00 20.76C8.00 20.39 8.06 20.08 8.16 19.93C8.25 19.81 8.43 19.38 8.56 18.99C9.73 15.57 12.36 13.04 15.86 11.97C16.37 11.81 17.07 11.60 17.42 11.49C18.38 11.19 21.15 11.20 22.14 11.50C24.88 12.33 25.45 12.58 26.87 13.51C29.07 14.97 30.71 17.12 32.87 21.40C37.79 31.14 42.39 34.82 49.69 34.84C55.19 34.86 59.71 32.66 63.19 28.28C64.62 26.49 65.23 25.48 67.10 21.86C70.70 14.89 72.95 12.77 77.98 11.62C82.37 10.62 87.59 12.73 90.08 16.49C90.73 17.47 92.00 20.02 92.00 20.34C92.00 21.12 89.61 22.28 88.01 22.27C87.00 22.27 86.46 21.98 85.14 20.71C79.84 15.61 77.02 16.40 72.80 24.12C68.95 31.18 67.18 33.47 63.04 36.78C62.15 37.49 62.17 37.55 63.63 38.56C74.78 46.34 78.98 58.46 74.80 70.74C71.98 79.00 64.27 85.82 55.40 87.90C52.29 88.63 48.64 88.92 47.12 88.56ZM50.31 82.75C61.78 81.46 69.72 73.14 70.10 62.01C70.61 47.00 55.18 36.58 41.26 42.54C27.37 48.49 24.42 65.46 35.29 76.91C39.74 81.60 44.40 83.41 50.31 82.75Z",
  gemini: "M11.48 89.72C11.19 89.50 10.67 88.95 10.31 88.48C9.95 88.02 9.38 87.40 9.04 87.11C7.56 85.82 7.73 85.13 9.94 83.47C15.16 79.55 21.11 76.77 27.38 75.32C30.55 74.58 31.50 73.98 31.92 72.42C32.10 71.76 32.08 27.63 31.90 27.03C31.54 25.83 30.85 25.43 27.84 24.70C21.41 23.12 15.54 20.38 10.28 16.51C7.99 14.82 7.79 14.28 8.92 12.69C11.02 9.71 12.51 9.53 15.82 11.86C22.05 16.25 29.50 18.81 38.82 19.79C55.47 21.53 69.27 19.65 80.82 14.04C82.85 13.06 84.24 12.20 85.71 11.03C87.82 9.35 88.30 9.44 90.43 11.89C92.62 14.40 92.57 14.70 89.61 16.80C84.07 20.73 78.48 23.21 71.64 24.75C68.69 25.41 67.81 26.00 67.42 27.60C67.26 28.25 67.34 71.94 67.51 72.49C67.84 73.60 68.65 74.14 70.68 74.59C78.23 76.28 85.73 79.70 90.59 83.67C92.40 85.15 92.34 86.02 90.28 88.11C88.42 90.01 87.42 89.95 84.26 87.75C77.53 83.05 70.69 80.84 59.46 79.74C52.10 79.02 42.93 79.25 36.49 80.31C28.07 81.70 18.86 85.20 14.37 88.74C12.38 90.32 12.30 90.34 11.48 89.72ZM45.22 72.46C47.62 72.32 52.57 72.33 55.15 72.47C59.59 72.72 59.89 72.69 60.32 71.80C60.59 71.27 60.62 28.56 60.36 27.92C59.98 27.03 60.28 27.05 52.82 27.34C50.56 27.42 48.94 27.42 46.59 27.34C39.14 27.06 39.50 27.03 39.13 27.91C38.89 28.47 38.89 71.31 39.12 71.87C39.49 72.74 39.82 72.77 45.22 72.46Z",
  cancer: "M47.19 88.64C47.13 88.58 46.11 88.47 43.73 88.26C29.42 87.04 17.96 82.08 10.62 73.97C8.60 71.74 8.76 71.04 11.65 69.31C13.29 68.33 13.60 68.34 14.64 69.46C21.11 76.46 28.04 79.85 39.87 81.79C44.15 82.49 46.53 82.62 52.75 82.47C58.45 82.34 59.20 82.22 61.82 80.99C63.86 80.04 63.84 79.60 61.67 77.88C55.32 72.83 52.93 66.52 54.42 58.79C57.14 44.72 74.01 38.95 85.13 48.28C89.83 52.22 92.55 58.84 91.76 64.41C90.90 70.44 88.35 74.87 83.90 78.02C76.01 83.62 65.29 87.20 53.27 88.26C52.53 88.33 51.50 88.44 50.99 88.50C49.92 88.63 47.28 88.72 47.19 88.64ZM76.70 75.15C81.50 73.86 85.60 68.37 85.75 63.01C86.04 52.75 74.74 46.20 66.10 51.63C58.35 56.49 57.74 67.82 64.96 72.70C68.12 74.82 73.63 75.98 76.70 75.15ZM25.21 56.06C15.53 54.89 8.26 46.94 8.03 37.30C7.98 35.43 7.96 35.60 8.62 32.76C9.78 27.78 12.31 24.29 16.97 21.22C24.71 16.11 34.73 12.69 44.76 11.73C45.45 11.67 46.33 11.56 46.73 11.50C47.72 11.34 54.86 11.27 55.60 11.41C55.91 11.47 56.89 11.60 57.78 11.69C71.16 13.04 82.77 18.31 89.47 26.06C91.27 28.14 91.31 28.49 89.87 29.31C89.59 29.48 89.02 29.93 88.60 30.32C86.97 31.87 86.77 31.82 84.02 29.06C77.12 22.12 68.87 18.58 58.18 17.96C47.22 17.33 42.02 17.59 37.81 18.96C35.47 19.73 35.37 19.91 36.78 20.86C43.14 25.15 46.46 31.67 45.87 38.68C45.15 47.25 39.18 54.01 30.78 55.76C29.55 56.02 26.32 56.19 25.21 56.06ZM28.33 50.06C39.12 48.79 43.90 36.08 36.48 28.35C30.73 22.36 21.51 23.00 16.52 29.73C10.74 37.51 15.95 49.07 25.69 50.09C26.90 50.22 26.92 50.22 28.33 50.06Z",
  leo: "M73.06 88.86C72.75 88.78 72.08 88.65 71.57 88.55C62.48 86.91 56.36 76.30 58.11 65.24C58.73 61.36 59.64 58.53 62.35 52.01C65.38 44.75 66.19 42.09 66.93 37.08C68.69 25.21 62.48 17.46 51.24 17.45C45.37 17.45 41.06 19.91 38.73 24.57C37.33 27.37 36.91 29.68 36.92 34.40C36.93 41.90 38.13 46.65 41.41 52.18C44.05 56.64 45.09 60.48 44.84 64.83C44.40 72.29 39.75 78.48 32.68 81.03C27.28 82.98 21.93 82.50 17.21 79.64C5.05 72.30 4.99 54.83 17.11 47.91C21.36 45.48 25.44 44.66 29.12 45.49C31.33 45.99 31.51 45.63 30.92 41.93C29.76 34.74 30.00 29.87 31.74 24.52C33.46 19.28 36.42 15.70 40.86 13.52C43.03 12.45 44.90 11.93 49.43 11.13C51.37 10.79 54.43 11.05 57.88 11.86C66.43 13.86 71.91 19.79 73.44 28.70C73.67 30.06 73.71 35.70 73.49 37.18C72.66 42.91 71.43 47.13 68.55 54.12C65.25 62.13 64.48 64.79 64.48 68.22C64.48 74.77 68.15 81.15 72.39 81.95C76.28 82.68 79.84 81.77 82.22 79.44C83.79 77.90 84.49 76.52 85.27 73.43C85.63 71.97 86.11 71.72 88.51 71.72C91.24 71.72 92.00 72.13 92.00 73.62C92.00 74.08 91.96 74.50 91.90 74.56C91.85 74.61 91.64 75.26 91.43 75.99C89.53 82.62 85.70 86.63 79.77 88.20C77.37 88.83 74.22 89.14 73.06 88.86ZM29.82 75.79C34.14 74.64 38.56 68.06 38.34 63.12C37.83 52.03 23.46 47.85 16.72 56.85C13.02 61.78 14.39 69.91 19.52 73.36C22.17 75.15 27.50 76.41 29.82 75.79Z",
  virgo: "M74.89 91.79C72.78 91.16 72.26 90.97 71.31 90.49C69.15 89.41 67.77 88.16 66.25 85.92C65.11 84.24 64.68 84.15 62.54 85.21C58.92 87.00 55.38 87.37 52.06 86.31C50.22 85.72 49.82 85.14 50.38 83.85C50.54 83.49 50.74 82.94 50.83 82.62C51.32 80.91 51.96 80.51 53.61 80.91C55.53 81.38 57.20 81.27 59.49 80.52C61.78 79.78 62.78 78.76 63.29 76.68C63.53 75.71 63.61 27.87 63.38 26.38C62.84 22.99 61.23 21.48 57.73 21.12C53.45 20.67 50.07 22.60 48.96 26.13C48.69 27.01 48.69 27.01 48.64 50.34C48.58 76.63 48.67 73.99 47.86 75.06C46.92 76.31 44.56 76.50 43.33 75.43L42.99 75.13L42.99 51.41C43.00 36.70 42.97 27.38 42.91 26.88C42.43 22.81 40.48 21.12 36.24 21.09C31.58 21.07 28.66 23.37 28.12 27.49C28.07 27.88 28.03 37.64 28.03 50.53C28.02 75.99 28.09 74.04 27.14 75.14C26.15 76.26 23.37 76.27 22.64 75.15C22.49 74.93 22.48 72.92 22.48 50.37C22.49 24.31 22.50 24.62 22.05 22.44C21.24 18.55 19.12 16.48 13.56 14.16C11.39 13.26 11.13 13.07 10.59 11.96C9.86 10.47 11.04 7.80 12.31 8.05C18.74 9.30 23.08 12.17 25.89 17.03C26.66 18.36 26.65 18.36 27.92 17.70C32.56 15.29 36.46 14.79 40.44 16.12C42.02 16.64 43.12 17.24 45.27 18.72C46.22 19.38 46.56 19.36 47.52 18.55C52.24 14.60 60.29 14.33 65.09 17.96C67.19 19.55 68.58 21.94 69.17 24.95C69.37 25.99 69.38 26.32 69.42 33.37C69.46 40.70 69.47 40.96 69.79 40.96C69.86 40.96 70.48 40.20 71.17 39.27C75.05 34.08 78.64 30.77 83.59 27.78C86.51 26.03 87.23 25.91 87.82 27.06C88.19 27.78 88.89 31.45 89.23 34.44C89.31 35.22 89.44 36.12 89.50 36.44C89.66 37.24 89.65 43.68 89.49 44.60C89.43 44.98 89.28 45.98 89.17 46.84C88.30 53.54 85.86 59.97 81.94 65.90C80.29 68.40 78.95 70.08 75.76 73.68C71.57 78.41 71.58 78.40 71.05 79.85C69.97 82.86 72.00 85.35 76.29 86.25C77.92 86.60 78.13 86.90 78.14 88.94C78.15 90.66 77.85 91.20 76.61 91.75C75.96 92.04 75.74 92.05 74.89 91.79ZM71.83 69.42C78.09 63.06 82.48 54.17 83.80 45.19C84.34 41.55 83.74 35.44 82.85 35.34C82.18 35.26 78.27 39.21 76.18 42.08C70.93 49.25 68.60 58.97 69.53 69.80C69.68 71.51 69.78 71.50 71.83 69.42Z",
  libra: "M10.25 75.12C9.50 75.01 8.92 74.75 8.66 74.40C7.66 73.07 8.00 70.06 9.22 69.44C9.94 69.07 89.97 69.07 90.74 69.43C91.59 69.82 91.84 70.46 91.84 72.13C91.84 74.07 91.29 74.91 89.87 75.10C89.25 75.18 10.83 75.20 10.25 75.12ZM63.73 55.56C62.77 55.36 62.55 54.70 63.06 53.51C63.91 51.52 64.32 50.46 64.55 49.63C67.45 38.91 57.74 28.69 46.94 31.10C37.78 33.14 33.06 41.58 35.85 50.94C36.82 54.20 36.77 54.71 35.44 54.96C34.47 55.14 9.61 55.13 9.19 54.95C7.90 54.38 7.54 51.08 8.64 49.87C9.17 49.28 8.62 49.30 18.51 49.34C28.53 49.37 28.27 49.39 28.82 48.74C29.22 48.25 29.29 47.82 29.38 45.23C29.58 39.37 31.33 35.03 35.04 31.20C43.32 22.65 56.64 22.70 64.96 31.30C69.08 35.56 70.72 39.80 70.72 46.17C70.72 49.05 70.76 49.23 71.48 49.60C71.87 49.79 72.08 49.80 81.21 49.80C91.26 49.81 90.73 49.78 91.32 50.33C92.38 51.32 92.11 54.86 90.94 55.41C90.58 55.58 64.53 55.73 63.73 55.56Z",
  scorpio: "M87.75 90.63C86.81 88.58 85.89 88.40 82.73 89.65C72.41 93.73 63.36 87.95 61.91 76.37C61.83 75.73 61.78 68.85 61.74 51.63C61.68 27.78 61.68 27.78 61.47 27.01C60.65 24.07 58.90 22.91 55.27 22.90C51.80 22.89 49.50 24.14 48.22 26.73C47.44 28.31 47.52 25.81 47.46 52.06C47.41 77.94 47.47 75.67 46.84 76.72C45.73 78.60 42.62 79.14 41.33 77.67L41.04 77.34L41.04 52.80C41.04 26.82 41.06 27.52 40.62 26.32C40.04 24.69 38.51 23.55 36.22 23.04C32.46 22.20 28.30 24.07 27.16 27.13C26.62 28.57 26.65 26.97 26.64 52.39C26.63 74.91 26.62 75.78 26.45 76.29C25.85 78.08 24.82 78.90 23.18 78.89C22.27 78.89 21.17 78.57 20.77 78.19C20.22 77.68 20.26 79.58 20.23 52.09C20.20 24.76 20.23 26.17 19.73 24.02C18.70 19.52 15.95 17.01 10.49 15.62C8.14 15.01 8.00 14.86 8.00 12.95C8.00 9.42 9.08 8.04 11.21 8.85C11.47 8.95 12.51 9.30 13.51 9.62C18.24 11.15 21.76 13.73 23.94 17.29C24.88 18.81 25.46 18.92 27.54 17.99C33.24 15.43 38.21 15.71 42.58 18.82C44.49 20.18 44.79 20.20 46.58 19.00C54.37 13.82 64.86 16.44 67.55 24.23C68.25 26.27 68.18 23.81 68.25 50.72C68.31 75.75 68.30 75.35 68.73 77.30C70.10 83.63 76.65 86.51 81.89 83.09C83.11 82.30 83.24 81.84 82.61 80.51C81.89 78.96 82.01 78.88 84.40 79.35C86.12 79.69 88.62 80.15 89.99 80.36C92.08 80.70 92.30 81.01 91.67 82.73C90.81 85.10 88.64 90.78 88.51 91.04C88.27 91.49 88.10 91.40 87.75 90.63Z",
  sagittarius: "M12.83 91.37C11.67 90.43 9.88 88.49 9.50 87.76C9.16 87.11 9.16 87.11 9.49 86.49C9.95 85.61 13.10 82.25 20.93 74.32C25.58 69.60 25.55 69.76 22.38 66.78C19.09 63.67 12.08 56.72 11.81 56.29C11.28 55.44 11.52 54.79 12.80 53.60C13.31 53.13 14.13 52.28 14.62 51.72C15.64 50.55 16.08 50.33 16.85 50.58C17.33 50.74 17.19 50.61 25.16 58.39C31.46 64.53 30.74 64.40 34.81 60.11C35.93 58.93 38.08 56.71 39.58 55.18C41.09 53.64 44.78 49.84 47.79 46.74C50.80 43.64 54.67 39.66 56.40 37.90C58.13 36.14 62.10 32.06 65.24 28.83C68.37 25.59 72.08 21.80 73.47 20.40C76.59 17.28 76.67 17.14 75.88 16.36L75.53 16.01L61.13 16.04C46.72 16.08 46.72 16.08 46.16 15.79C45.17 15.28 45.05 14.91 45.06 12.26C45.07 9.34 45.19 8.99 46.39 8.38C47.30 7.91 88.12 7.91 89.15 8.38C90.86 9.15 90.81 8.68 90.65 21.14C90.54 29.27 90.54 33.90 90.65 41.39C90.83 54.26 91.13 53.42 86.47 53.43C82.02 53.44 82.49 55.31 82.51 37.80C82.52 28.29 82.49 23.64 82.41 23.43C82.16 22.78 82.98 21.99 70.42 34.94C67.38 38.07 63.50 42.05 61.81 43.78C60.11 45.51 55.64 50.09 51.86 53.96C48.09 57.83 43.44 62.57 41.54 64.49C36.62 69.46 36.53 69.77 39.28 72.25C39.93 72.83 42.37 75.15 44.71 77.40C47.04 79.65 49.15 81.66 49.38 81.86C50.35 82.71 50.76 83.76 50.40 84.47C50.32 84.61 49.71 85.28 49.03 85.96C48.35 86.63 47.47 87.53 47.09 87.95C46.27 88.85 45.79 89.03 45.09 88.69C44.69 88.51 41.13 85.11 35.17 79.24C30.91 75.04 31.28 75.04 27.26 79.22C13.40 93.61 14.47 92.71 12.83 91.37Z",
  capricorn: "M32.57 83.77C32.73 80.46 32.73 80.45 36.62 80.36C40.75 80.27 42.94 79.70 45.61 78.01C50.36 75.02 54.13 68.62 55.37 61.48C56.07 57.45 56.34 43.52 55.86 36.13C55.57 31.62 54.87 26.04 54.40 24.33C52.82 18.72 46.51 18.99 42.00 24.85C37.32 30.92 34.19 40.14 33.59 49.61C33.41 52.48 33.07 52.83 30.49 52.83C27.97 52.83 27.73 52.53 27.73 49.37C27.73 47.62 27.66 46.29 27.43 43.65C27.25 41.64 27.01 40.00 26.55 37.69C24.89 29.27 20.07 24.41 11.55 22.56C10.12 22.26 9.45 21.82 8.76 20.75C7.53 18.85 7.90 16.86 9.48 16.87C12.44 16.91 17.12 18.20 19.97 19.76C24.21 22.09 28.33 26.58 30.12 30.83C30.84 32.55 31.08 32.91 31.40 32.73C31.48 32.69 32.33 31.08 33.29 29.14C35.46 24.80 36.58 22.91 37.91 21.31C38.14 21.03 38.57 20.51 38.88 20.14C40.98 17.58 43.85 16.01 48.05 15.12C50.11 14.68 50.95 14.65 52.04 14.98C57.78 16.74 60.20 21.27 60.94 31.64C61.25 35.96 61.37 37.98 61.52 41.89C61.71 46.85 61.79 46.99 63.43 45.49C71.13 38.49 82.36 39.38 88.48 47.46C94.44 55.34 92.62 66.25 84.43 71.75C76.98 76.76 69.55 75.40 61.47 67.55C60.02 66.14 59.97 66.15 59.45 67.58C57.95 71.75 56.18 75.06 54.18 77.42C52.63 79.25 52.22 79.70 51.74 80.08C51.46 80.32 51.00 80.72 50.73 80.97C49.08 82.52 46.52 83.98 43.97 84.82C43.53 84.96 43.14 85.12 43.11 85.17C43.08 85.22 40.89 85.26 37.77 85.26L32.49 85.26L32.57 83.77ZM77.30 68.89C85.62 67.19 89.21 57.66 84.10 50.81C78.76 43.64 68.06 45.08 64.45 53.47C63.44 55.81 63.41 59.23 64.38 61.72C66.41 66.94 71.91 69.99 77.30 68.89Z",
  aquarius: "M36.12 77.42C35.79 77.22 35.24 76.64 33.69 74.88C33.13 74.24 32.35 73.37 31.96 72.95C31.57 72.52 30.71 71.57 30.04 70.82C29.37 70.08 28.50 69.12 28.11 68.70C27.72 68.28 26.99 67.45 26.49 66.87C24.49 64.55 24.13 64.24 23.45 64.24C22.69 64.24 22.45 64.44 20.51 66.67C20.01 67.25 19.26 68.09 18.84 68.54C18.42 68.99 17.58 69.93 16.97 70.62C16.35 71.30 15.60 72.15 15.30 72.49C14.99 72.84 14.35 73.56 13.89 74.10C12.44 75.78 11.94 75.86 10.74 74.62C10.43 74.31 9.90 73.86 9.57 73.63C7.40 72.15 7.39 72.20 10.84 68.34C11.14 68.00 11.87 67.17 12.46 66.51C13.04 65.85 13.84 64.97 14.23 64.54C14.62 64.12 15.47 63.18 16.11 62.47C16.75 61.75 17.59 60.81 17.98 60.39C18.37 59.96 19.17 59.07 19.75 58.41C22.32 55.53 22.70 55.13 23.06 55.01C23.78 54.77 23.93 54.92 29.08 60.64C29.72 61.36 30.58 62.31 31.00 62.76C31.42 63.22 32.22 64.11 32.77 64.74C36.76 69.27 36.43 69.22 39.31 65.89C40.94 64.01 42.04 62.75 43.54 61.06C44.95 59.48 46.51 57.68 47.57 56.44C49.03 54.71 49.84 54.70 51.27 56.36C51.99 57.19 53.75 59.08 55.93 61.34C56.74 62.18 58.04 63.58 58.82 64.44C63.08 69.14 63.16 69.15 66.07 65.60C67.29 64.12 67.77 63.56 68.95 62.22C69.84 61.20 70.27 60.71 72.09 58.65C72.59 58.09 73.30 57.28 73.67 56.85C75.65 54.57 75.96 54.52 77.59 56.32C78.08 56.85 79.11 57.95 79.89 58.77C80.67 59.59 82.34 61.34 83.59 62.67C84.84 64.00 86.67 65.91 87.64 66.92C91.62 71.03 92.14 71.66 91.87 72.07C91.26 72.96 89.09 75.00 88.33 75.39C87.66 75.74 87.27 75.58 86.57 74.65C86.31 74.30 84.99 72.89 83.65 71.53C81.17 69.00 78.78 66.47 77.64 65.18C76.11 63.43 75.76 63.57 72.75 67.13C72.33 67.62 71.74 68.30 71.43 68.65C71.12 68.99 70.49 69.72 70.01 70.27C69.54 70.81 68.96 71.47 68.74 71.73C68.28 72.23 67.32 73.36 66.21 74.68C64.21 77.07 63.83 77.41 63.21 77.41C62.83 77.41 62.15 77.02 61.74 76.56C60.07 74.69 58.73 73.22 57.65 72.09C56.41 70.79 54.32 68.54 51.91 65.92C49.82 63.65 49.30 63.66 47.31 66.00C46.84 66.55 46.20 67.29 45.90 67.63C45.59 67.98 44.93 68.73 44.43 69.31C43.93 69.88 43.24 70.66 42.91 71.03C41.56 72.51 40.54 73.68 38.62 75.93C37.23 77.56 36.78 77.83 36.12 77.42ZM35.97 44.79C35.58 44.58 34.99 43.98 33.59 42.35C33.08 41.77 32.35 40.95 31.96 40.52C31.57 40.09 30.71 39.14 30.04 38.40C29.37 37.66 28.55 36.75 28.21 36.38C27.66 35.76 27.26 35.30 25.44 33.17C23.69 31.11 23.02 31.26 20.46 34.29C19.67 35.23 18.27 36.78 16.82 38.34C16.34 38.85 15.54 39.74 15.04 40.32C12.43 43.36 11.89 43.57 10.68 42.10C10.47 41.85 9.95 41.39 9.52 41.09C8.77 40.56 8.00 39.77 8.00 39.53C8.00 39.47 8.17 39.15 8.37 38.83C8.72 38.29 9.20 37.73 10.99 35.77C11.38 35.34 12.22 34.41 12.86 33.69C13.50 32.97 14.33 32.06 14.69 31.66C15.05 31.27 15.82 30.40 16.41 29.74C17.00 29.07 17.77 28.21 18.13 27.81C18.49 27.41 19.25 26.57 19.80 25.94C22.67 22.68 22.98 22.38 23.43 22.41C23.88 22.44 24.05 22.62 27.56 26.49C28.25 27.27 29.16 28.27 29.58 28.72C30.00 29.17 30.84 30.11 31.46 30.80C32.07 31.49 32.78 32.28 33.03 32.56C33.28 32.85 33.89 33.55 34.38 34.12C36.48 36.57 36.78 36.49 40.17 32.52C41.06 31.48 42.17 30.22 43.11 29.18C43.44 28.81 44.15 28.01 44.68 27.41C45.21 26.80 45.87 26.05 46.15 25.73C46.43 25.42 47.00 24.75 47.42 24.26C48.51 22.96 49.13 22.39 49.46 22.39C49.79 22.39 50.57 23.14 53.60 26.38C54.68 27.55 56.10 29.05 56.74 29.73C57.38 30.40 58.41 31.52 59.02 32.22C62.93 36.64 63.26 36.68 66.12 33.12C67.08 31.93 68.54 30.22 70.27 28.27C71.31 27.08 72.02 26.28 73.31 24.80C75.96 21.77 75.64 21.83 77.68 23.97C78.51 24.85 79.84 26.25 80.65 27.10C81.46 27.95 83.17 29.75 84.45 31.10C85.73 32.46 87.47 34.28 88.31 35.15C89.16 36.02 90.31 37.24 90.87 37.88C92.28 39.46 92.31 39.28 90.30 41.25C88.14 43.37 87.73 43.53 86.96 42.57C86.75 42.31 85.46 40.95 84.10 39.56C82.73 38.16 80.82 36.16 79.84 35.11C77.09 32.14 76.88 31.94 76.40 31.81C75.61 31.60 75.09 31.94 73.72 33.59C73.43 33.93 72.79 34.68 72.29 35.25C71.79 35.82 71.13 36.58 70.82 36.93C70.52 37.28 69.86 38.03 69.35 38.60C68.19 39.91 67.76 40.42 65.95 42.57C63.33 45.69 63.29 45.70 60.83 43.07C60.02 42.20 58.55 40.63 57.57 39.57C56.58 38.52 55.27 37.13 54.66 36.48C54.05 35.83 52.92 34.61 52.15 33.77C49.76 31.14 49.33 31.14 47.11 33.77C45.52 35.67 44.87 36.42 42.20 39.41C41.37 40.34 40.15 41.73 38.74 43.36C37.36 44.95 36.81 45.23 35.97 44.79Z",
  pisces: "M20.93 91.69C20.18 91.32 17.93 89.14 17.57 88.44C17.12 87.54 17.26 87.01 18.36 85.45C22.63 79.45 25.31 72.41 26.88 63.12C27.99 56.52 27.75 55.39 25.28 55.51C22.62 55.63 22.66 55.69 22.66 51.76C22.66 48.07 22.75 47.92 25.08 47.91C26.67 47.91 27.20 47.75 27.48 47.18C27.78 46.57 27.52 42.62 26.88 38.30C25.36 27.92 22.76 20.99 18.09 14.89C16.74 13.13 16.74 12.83 18.07 11.60C18.52 11.18 19.38 10.37 19.99 9.79C21.27 8.57 21.98 8.00 22.23 8.00C23.31 8.00 28.31 15.79 30.24 20.49C32.82 26.77 34.89 36.55 35.17 43.69C35.30 47.09 35.49 47.61 36.71 47.84C38.02 48.10 62.38 47.92 62.98 47.66C64.09 47.17 64.44 46.35 64.60 43.86C65.47 30.66 68.59 20.35 74.23 12.06C77.21 7.67 78.72 7.35 81.16 10.57C82.89 12.86 83.02 13.36 82.11 14.45C76.63 21.06 73.02 31.60 72.36 42.98C72.09 47.50 72.29 47.91 74.74 47.91C77.14 47.92 77.29 48.13 77.29 51.72C77.28 55.48 77.18 55.64 74.72 55.60C72.31 55.57 72.13 55.88 72.59 59.38C73.84 68.91 76.01 76.14 79.35 81.87C80.37 83.61 82.05 86.07 82.69 86.73C83.31 87.40 83.20 87.76 81.89 89.24C78.65 92.90 77.21 92.87 74.68 89.10C69.38 81.22 66.14 71.58 64.95 60.14C64.62 57.02 64.27 56.22 63.02 55.73C62.40 55.48 37.43 55.55 36.82 55.80C35.66 56.26 35.37 56.94 35.05 59.91C33.76 72.12 30.74 81.11 25.23 89.10C23.29 91.91 22.42 92.44 20.93 91.69Z"
};

// shared.mjs
var cup = readCup(zodiac_cup_v1_default);
var ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth", "Eleventh", "Twelfth"];
var day = (iso, options) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "long", ...options });
var price = (usd) => `$${usd.toFixed(Math.max(2, 3 - Math.floor(Math.log10(usd))))}`;
var CLOSED = day(`${zodiac_cup_v1_default.scoredTo}T00:00:00Z`);
var COUNTED = day(zodiac_cup_v1_default.crowd.readAt);
var WALLETS = formatCount(zodiac_cup_v1_default.crowd.holders.reduce((sum, n) => sum + n, 0));
var TWELVE = SIGNS.map((sign, i) => {
  const asset = zodiacs_registry_default.assets.find((item) => item.sign === sign.slug);
  const place = cup.total.filter((points) => points > cup.total[i]).length;
  const top = Math.max(...cup.total);
  return {
    ...sign,
    ...ASTROFOLIO_CARDS.find((card2) => card2.sign === sign.slug),
    glyph: glyphs_default[sign.slug],
    wallets: formatCount(zodiac_cup_v1_default.crowd.holders[i]),
    price: price(cup.closes[i]),
    address: asset.native.address,
    fomo: `https://fomo.family/coin?address=${asset.native.address}&chainId=1399811149`,
    place: cup.total.filter((points) => points === cup.total[i]).length > 1 ? `Joint ${ORDINALS[place].toLowerCase()}` : ORDINALS[place],
    points: formatPoints(cup.total[i]),
    behind: formatPoints(top - cup.total[i]),
    leader: SIGNS[cup.total.indexOf(top)].name
  };
});
function opening() {
  const asked = TWELVE.findIndex(({ slug }) => slug === new URLSearchParams(location.search).get("sign"));
  if (asked >= 0) return asked;
  const now = /* @__PURE__ */ new Date();
  const key = (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
  const starts = [321, 420, 521, 621, 723, 823, 923, 1023, 1122, 1222, 120, 219];
  if (key >= 1222 || key < 120) return 9;
  return starts.reduce((found, start, i) => start <= key && (found < 0 || start > starts[found]) ? i : found, -1);
}
var $ = (selector, root2 = document) => root2.querySelector(selector);
var $$ = (selector, root2 = document) => [...root2.querySelectorAll(selector)];
var still = () => matchMedia("(prefers-reduced-motion: reduce)").matches || sessionStorage.getItem("zodiacs:motion-paused") === "1";
var figure = (sign, size = 768) => `/__cursor/assets/sculptures/${size}/${sign.slug}.webp`;
var glyph = (sign) => `<svg class="o-glyph" viewBox="0 0 100 100" aria-hidden="true"><path d="${sign.glyph}"/></svg>`;
var buy = (sign, words2 = `Buy ${sign.name} in Fomo`) => `<a class="o-buy" href="${sign.fomo}" target="_blank" rel="external nofollow noopener">${words2}</a>`;
var RISK = "Prices can swing sharply and may fall to zero. Buy only what you can afford to lose.";
var owns = (sign) => `You buy the ${sign.name} token, not the figure, in Fomo, a free trading app. ${RISK}`;
var skies = /* @__PURE__ */ new Map();
function sky(sign) {
  if (!skies.has(sign.slug)) {
    skies.set(sign.slug, fetch(`/__cursor/assets/constellations/${sign.slug}.svg`).then((file) => file.text()).then((text) => {
      const chart = new DOMParser().parseFromString(text, "image/svg+xml");
      const lines = [...chart.querySelectorAll('g[fill="none"] path')].map((path) => path.getAttribute("d"));
      const stars = [...chart.querySelectorAll("circle.star")].map((star) => ["cx", "cy", "r"].map((name) => Number(star.getAttribute(name))).concat(star.classList.contains("focus")));
      const xs = stars.map(([x]) => x);
      const ys = stars.map(([, y]) => y);
      const box = [Math.min(...xs) - 30, Math.min(...ys) - 30, Math.max(...xs) - Math.min(...xs) + 60, Math.max(...ys) - Math.min(...ys) + 60];
      return `<svg class="o-sky" viewBox="${box.join(" ")}" role="img" aria-label="The stars of ${sign.name}, drawn from a star catalogue">
        ${lines.map((d, i) => `<path d="${d}" pathLength="1" style="--i:${i}"/>`).join("")}
        ${stars.map(([x, y, r, lead], i) => `<circle cx="${x}" cy="${y}" r="${(r * 1.1).toFixed(1)}" style="--i:${i}"/>${lead ? `<circle class="lead" cx="${x}" cy="${y}" r="13"/>` : ""}`).join("")}
      </svg>`;
    }));
  }
  return skies.get(sign.slug);
}
var STEPS = (name) => [
  ["Get the app", "Fomo is a free trading app for iPhone, Android and the web. Sign in with an email address or Apple ID."],
  ["Add funds", "Use Apple Pay where it is offered, or send money from a wallet or exchange you already have. Start small."],
  [`Open ${name}`, `The button takes you straight to ${name}. Read the screen, then buy.`]
];
var STORES = `<p class="o-stores"><a href="https://apps.apple.com/us/app/fomo-never-miss-out/id6741115427" rel="external nofollow noopener"><img src="/__cursor/assets/badges/app-store-en.svg" width="144" height="48" alt="Download on the App Store"></a><a href="https://play.google.com/store/apps/details?id=family.fomo.app" rel="external nofollow noopener"><img src="/__cursor/assets/badges/google-play-en.png" width="160" height="62" alt="Get it on Google Play"></a></p>`;
var PHONE = '<div class="o-phone"><video muted loop playsinline preload="none" poster="/__cursor/assets/fomo/fomo-zodiacs-poster.webp" aria-label="The Fomo app listing the twelve Zodiacs in one account"><source src="/__cursor/assets/fomo/fomo-zodiacs.mp4" type="video/mp4"></video></div>';
var WHO = "Zodiacs.org runs Astrofolio. We hold some of these coins and take no fee when you buy one. They are thinly traded and can fall to zero, so buy only what you can afford to lose. The astrology tools and guides stay free whether you buy or not.";
var MORE = '<nav class="o-more" aria-label="More from Astrofolio"><a href="/thesis/">The 2,400 year story</a><a href="/registry/">Check an address</a><a href="/registry/collection/">See what an address holds</a><a href="https://shop.app/m/41mzeq7f2h" rel="external noopener">Hoodie, cap and T-shirt</a></nav>';
async function mount(name, html, { cupAt, onCup } = {}) {
  const stack = await new Promise((done) => {
    const look = () => {
      const found = $("#root .campaign-stack");
      if (found) done(found);
      else requestAnimationFrame(look);
    };
    look();
  });
  const root2 = document.createElement("div");
  root2.className = `opt opt--${name}`;
  root2.id = "options";
  root2.innerHTML = html;
  stack.after(root2);
  document.documentElement.classList.add("has-option");
  const seen = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
    if (target.tagName === "VIDEO") {
      if (isIntersecting && !still()) target.play().catch(() => {
      });
      else target.pause();
    } else if (isIntersecting) {
      target.classList.add("is-in");
      seen.unobserve(target);
    }
  }), { threshold: 0.18 });
  $$(".rise, .o-phone video", root2).forEach((node) => seen.observe(node));
  const jump = (node, above = 0) => scrollTo({ top: node.getBoundingClientRect().top + scrollY - above, behavior: still() ? "instant" : "smooth" });
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.('a[href="#the-twelve"], a[href="#buy"]');
    if (!link) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (link.hash === "#buy") jump($("[data-buying]", root2), 90);
    else jump(root2);
  }, true);
  if (cupAt) {
    const bundle = await import("/code/zodiac-cup.js");
    const mounted = await bundle.cup($(cupAt, root2), { choose: (slug) => onCup?.(TWELVE.findIndex((sign) => sign.slug === slug)) });
    mounted.update({ active: TWELVE[opening()].slug, mine: true, batch: { status: "error" }, motionPaused: still() });
    root2.cup = mounted;
  }
  const bar = document.createElement("nav");
  bar.className = "o-switch";
  bar.setAttribute("aria-label", "Prototype options");
  bar.innerHTML = ["yours", "ring", "atlas"].map((option, i) => `<a href="/${option}/#options"${option === name ? ' aria-current="page"' : ""}>${i + 1}. ${["Yours", "The Ring", "The Atlas"][i]}</a>`).join("");
  document.body.append(bar);
  if (location.hash === "#options") scrollTo({ top: root2.getBoundingClientRect().top + scrollY, behavior: "instant" });
  return root2;
}

// ring.mjs
var STEP = 30;
var at = opening();
var angle = -at * STEP;
var frame = 0;
var words = 0;
var root = await mount("ring", `
  <section class="stage" aria-label="The twelve cards, in a ring" aria-roledescription="carousel">
    <div class="ring" tabindex="0" role="group" aria-label="Spin with the left and right arrow keys, turn a card with Enter">
      <div class="ring__axis">${TWELVE.map((sign, i) => `
        <div class="slot" style="--h:${sign.hue};--a:${i * STEP}deg"><button class="tile" type="button" tabindex="-1" data-at="${i}" aria-expanded="false" aria-label="${sign.name}">
          <span class="tile__front"><img src="${figure(sign)}" alt="" draggable="false"><span>${sign.name}</span></span>
          <span class="tile__back"><span class="tile__mark">${glyph(sign)}</span><span class="tile__read"><span class="tile__sky"></span><span class="tile__story">${sign.story}</span><span class="tile__star">${sign.star.name}, ${sign.star.away}</span></span></span>
        </button></div>`).join("")}</div>
    </div>
    <button class="arrow arrow--back" type="button" aria-label="Previous sign"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
    <button class="arrow arrow--on" type="button" aria-label="Next sign"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
    <div class="stage__words" aria-live="polite"></div>
  </section>
  <section class="play" aria-labelledby="play-title"><header class="rise"><h2 id="play-title">Then they play each other.</h2><p>Every month the twelve signs meet in the Zodiac Cup. The points come from how each token\u2019s price moves. This table is counted to ${CLOSED}.</p></header><div class="cup-wrap"><div class="cup" id="cup-root"></div></div></section>
  <section data-buying class="take" aria-labelledby="take-title"><h2 class="rise" id="take-title">How to get yours.</h2><div class="take__grid rise"><ol></ol>${PHONE}<div class="take__side"><p class="take__buy"></p>${STORES}<p class="o-risk"></p></div></div></section>
  <section class="end rise"><p>${WHO}</p>${MORE}</section>
`, { cupAt: "#cup-root", onCup: (i) => go(i) });
var axis = $(".ring__axis", root);
var ring = $(".ring", root);
var tiles = $$(".tile", root);
var slots = $$(".slot", root);
function paint() {
  axis.style.transform = `translateZ(calc(var(--r) * -1)) rotateX(-5deg) rotateY(${angle}deg)`;
  slots.forEach((slot, i) => {
    const facing = Math.cos((i * STEP + angle) * Math.PI / 180);
    slot.style.setProperty("--dim", String(Math.min(1, 0.16 + 0.84 * Math.max(0, (facing + 1) / 2) ** 1.6)));
  });
}
function say() {
  const sign = TWELVE[at];
  root.style.setProperty("--h", sign.hue);
  $(".stage__words", root).innerHTML = `<h2>${sign.pride}</h2><p class="stage__act">${buy(sign)}<button type="button" class="over">Turn the card over</button></p><p class="o-risk">${owns(sign)}</p>`;
  $(".take ol", root).innerHTML = STEPS(sign.name).map(([title, text]) => `<li><h3>${title}</h3><p>${text}</p></li>`).join("");
  $(".take__buy", root).innerHTML = buy(sign);
  $(".take .o-risk", root).textContent = owns(sign);
  tiles.forEach((tile, i) => {
    tile.tabIndex = i === at ? 0 : -1;
    tile.setAttribute("aria-hidden", String(i !== at));
  });
}
function settle(to) {
  cancelAnimationFrame(frame);
  const next = (Math.round(-to / STEP) % 12 + 12) % 12;
  if (next !== at) {
    close();
    at = next;
    clearTimeout(words);
    words = setTimeout(say, 120);
    root.cup?.update({ active: TWELVE[at].slug, mine: true, batch: { status: "error" }, motionPaused: still() });
  }
  if (still()) {
    angle = to;
    paint();
    return;
  }
  const from = angle;
  const length = Math.min(1500, 620 + Math.abs(to - from) * 5);
  let start;
  const tick = (now) => {
    start ??= now;
    const t = Math.min(1, (now - start) / length);
    angle = from + (to - from) * (1 - (1 - t) ** 4);
    paint();
    if (t < 1) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}
var goal = () => Math.round(angle / STEP) * STEP;
function go(i) {
  const away = ((-i * STEP - angle) % 360 + 540) % 360 - 180;
  settle(Math.round((angle + away) / STEP) * STEP);
}
function close() {
  tiles.forEach((tile) => tile.setAttribute("aria-expanded", "false"));
  const button = $(".over", root);
  if (button) button.textContent = "Turn the card over";
}
async function flip() {
  const tile = tiles[at];
  const open = tile.getAttribute("aria-expanded") !== "true";
  close();
  if (!open) return;
  const box = $(".tile__sky", tile);
  box.innerHTML ||= await sky(TWELVE[at]);
  box.classList.remove("is-drawing");
  requestAnimationFrame(() => box.classList.add("is-drawing"));
  tile.setAttribute("aria-expanded", "true");
  $(".over", root).textContent = "Turn it back";
}
var drag = null;
ring.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  cancelAnimationFrame(frame);
  drag = { x: event.clientX, from: angle, moved: false, last: event.clientX, at: event.timeStamp, speed: 0 };
});
addEventListener("pointermove", (event) => {
  if (!drag) return;
  const moved = event.clientX - drag.x;
  if (Math.abs(moved) > 6) {
    drag.moved = true;
    ring.classList.add("is-held");
  }
  if (!drag.moved) return;
  drag.speed = (event.clientX - drag.last) / Math.max(1, event.timeStamp - drag.at);
  drag.last = event.clientX;
  drag.at = event.timeStamp;
  angle = drag.from + moved * (innerWidth < 700 ? 0.2 : 0.11);
  paint();
});
var quiet = false;
var release = () => {
  if (!drag) return;
  quiet = drag.moved;
  if (drag.moved) settle(Math.round((angle + drag.speed * 26) / STEP) * STEP);
  else if (angle !== goal()) settle(goal());
  drag = null;
  ring.classList.remove("is-held");
  setTimeout(() => {
    quiet = false;
  });
};
addEventListener("pointerup", release);
addEventListener("pointercancel", release);
root.addEventListener("click", (event) => {
  if (quiet) return;
  const tile = event.target.closest(".tile");
  if (tile) {
    if (Number(tile.dataset.at) === at) flip();
    else go(Number(tile.dataset.at));
  } else if (event.target.closest(".over")) flip();
  else if (event.target.closest(".arrow--back")) go((at + 11) % 12);
  else if (event.target.closest(".arrow--on")) go((at + 1) % 12);
});
$(".stage", root).addEventListener("keydown", (event) => {
  if (event.key === "ArrowRight") go((at + 1) % 12);
  else if (event.key === "ArrowLeft") go((at + 11) % 12);
  else if (event.key === "Escape") close();
  else if (event.key === "Enter" && event.target === ring) flip();
  else return;
  event.preventDefault();
});
say();
if (still()) paint();
else {
  const target = angle;
  angle += 150;
  paint();
  new IntersectionObserver((entries, watcher) => {
    if (entries[0].isIntersecting) {
      watcher.disconnect();
      settle(target);
    }
  }, { threshold: 0.35 }).observe(ring);
}
