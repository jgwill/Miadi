# Ports and adapters, dependency inversion, enterprise patterns

## Canonical concepts

| concept | source | meaning |
|---|---|---|
| ports and adapters (hexagonal architecture) | Cockburn 2005 [cockburn-2005] | the application talks to the outside through ports it defines. Adapters connect a port to a technology. Driving adapters call the application, driven adapters are called by it |
| dependency inversion principle | Martin 2003 [martin-2003] | high-level policy does not depend on low-level detail. Both depend on an abstraction, owned by the policy |
| adapter, strategy, bridge | Gamma et al. 1994 [gof-1994] | adapter converts one interface into the one a client expects. Strategy makes interchangeable algorithms selectable. Bridge separates an abstraction from its implementations |
| service layer, separated interface, gateway, plugin | Fowler 2002 [fowler-2002] | the service layer is the application's boundary of operations. A separated interface lives in one package and its implementation in another. A gateway wraps access to an external resource. A plugin binds the implementation by configuration |
| repository, application service, anticorruption layer | Evans 2003 [evans-2003] | the domain declares how it wants to find and keep things, and infrastructure implements it. An anticorruption layer translates another model so it does not leak in |
| service provider interface | Java `ServiceLoader` [java-serviceloader] | in Java's vocabulary the service is the interface and the provider is the implementation, found at run time |

## The three parts, named across the fields

| in `@miadi/media-provider` | hexagonal | DDD | Fowler, GoF |
|---|---|---|---|
| `MediaService` | the application, inside | application service | service layer |
| `MediaProvider` | driven port | repository interface | separated interface |
| `@miadi/media-provider-r2`, `-dropbox`, `HostProvider` | driven adapters | infrastructure | gateway, adapter |
| `MediaService.fromConfig` with its factories | configurator | | plugin |
| the media door at `media.sanctuaireagentique.com` | driving adapter | | remote facade |

## Findings for the media layer

- The port belongs to the service's package, not to an adapter's. That is the inversion: `@miadi/media-provider-r2` imports `@miadi/media-provider`, never the reverse.
- An adapter may decide how to talk to its vendor (the S3 client, multipart sizes, retries) and nothing about what the factory means (identity, who may read, where a stage lands). Those are the service's.
- Placement rules are Fowler's plugin and GoF's strategy made into configuration: which adapter receives a put is chosen at run time, by data a person writes.
- The word "service" collides. In Java it names the interface, in cloud vocabulary a vendor's product, in DDD a stateless operation. This factory uses it for what the platform offers, and says "provider" for where bytes live.

## Cautions

- A port that mirrors one vendor's API is that vendor's port in disguise (Cockburn's warning about leaking technology into the application). `MediaProvider` is shaped by the factory's needs: digest keys, refusals, declared capabilities. It is not shaped by S3's operations.
- The lowest common denominator: a port that offers only what every vendor offers wastes what some offer. Optional operations (`signedRead`, `reference`) with declared capabilities keep both.
- Abstraction before a second implementation is speculation. This port has three (host, Dropbox, R2), which meets the rule of three cited in `foundations/bounded-contexts-and-integration-contracts/`.
