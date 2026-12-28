// The two files shown at /developers/ai/#connect-swift. The optional macOS test builds and runs them.
export const AI_SWIFT_PACKAGE_SOURCE = `// swift-tools-version: 6.2.3
import PackageDescription

let package = Package(
    name: "SkyQuestion",
    platforms: [.macOS(.v26), .iOS(.v26)],
    dependencies: [
        .package(url: "https://github.com/modelcontextprotocol/swift-sdk.git", from: "1.0.0"),
    ],
    targets: [
        .executableTarget(
            name: "SkyQuestion",
            dependencies: [.product(name: "MCP", package: "swift-sdk")]
        ),
    ]
)`;

/** Sources/SkyQuestion/main.swift */
export const AI_SWIFT_QUICKSTART_SOURCE = `import Foundation
import FoundationModels
import MCP

// Apple Intelligence has to be turned on and its model downloaded.
guard SystemLanguageModel.default.isAvailable else {
    print("The system language model is not available:", SystemLanguageModel.default.availability)
    exit(1)
}

let endpoint = URL(string: "https://zodiacs.org/mcp")!

// The server card describes the server before you connect. It is optional.
if let card = try? await ServerCard.fetch(from: ServerCard.url(forEndpoint: endpoint)) {
    print(card.name, card.version)
}

let client = Client(name: "sky-question", version: "1.0.0")
try await client.connect(transport: HTTPClientTransport(endpoint: endpoint))

// Keep the tool definitions small enough to fit in the session.
let wanted: Set = ["get_sky", "check_sky_fact", "get_horoscope"]
let tools = try await client.listLanguageModelTools().filter { wanted.contains($0.name) }

let session = LanguageModelSession(tools: tools, instructions: "Answer sky questions with the Zodiacs tools.")
let answer = try await session.respond(to: "Is Mercury retrograde today?")
print(answer.content)

await client.disconnect()`;

// The quickstart test checks this selection against the published tools.
export const AI_SWIFT_QUICKSTART_TOOLS = ['get_sky', 'check_sky_fact', 'get_horoscope'] as const;
