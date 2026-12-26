# @miadi/profile-ui

React views for the circle and token sections of a Miadi profile. A connected site can render either view on its own using records its signed-in viewer is authorized to see.

```tsx
import { CircleMemberships, TokenList } from "@miadi/profile-ui";
import "@miadi/profile-ui/styles.css";

<CircleMemberships
  circles={memberships}
  renderName={(circle) => <a href={circleUrl(circle.circle_id)}>{circle.name}</a>}
/>
<TokenList tokens={tokenRecords} />
```

`CircleMemberships` puts the person's own circle first and adds name search and paging for long lists. `renderName` and `renderActions` let the host provide navigation and membership actions.

`TokenList` accepts token metadata (ID, label, and timestamps). The host can supply controls and inline details for active tokens via `renderActions` and `renderDetails`. Keep authentication, API calls, and one-time handling of newly issued credentials in the host.

The stylesheet uses the host's text color and accepts `--miadi-profile-row`, `--miadi-profile-border`, and `--miadi-profile-dim` overrides.
