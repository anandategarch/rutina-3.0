## UI Pro Max Search Results
**Domain:** react | **Query:** memoization dynamic import render performance
**Source:** react-performance.csv | **Found:** 5 results

### Result 1
- **Category:** Bundle Size
- **Issue:** Dynamic Imports
- **Platform:** React/Next.js
- **Description:** Use next/dynamic to lazy-load large components not needed on initial render
- **Do:** Use dynamic() for heavy components
- **Don't:** Import heavy components at top level
- **Code Example Good:** const Monaco = dynamic(() => import('./monaco'), { ssr: false })
- **Code Example Bad:** import { MonacoEditor } from './monaco-editor'
- **Severity:** Critical

### Result 2
- **Category:** Bundle Size
- **Issue:** Barrel Imports
- **Platform:** React/Next.js
- **Description:** Import directly from source files instead of barrel files to avoid loading unused modules
- **Do:** Import directly from source path
- **Don't:** Import from barrel/index files
- **Code Example Good:** import Check from 'lucide-react/dist/esm/icons/check'
- **Code Example Bad:** import { Check } from 'lucide-react'
- **Severity:** Critical

### Result 3
- **Category:** Rendering
- **Issue:** Conditional Render
- **Platform:** React/Next.js
- **Description:** Use ternary instead of && when condition can be 0 or NaN
- **Do:** Use explicit ternary for conditionals
- **Don't:** Use && with potentially falsy numbers
- **Code Example Good:** {count > 0 ? <Badge>{count}</Badge> : null}
- **Code Example Bad:** {count && <Badge>{count}</Badge>} // renders '0'
- **Severity:** Low

### Result 4
- **Category:** JS Perf
- **Issue:** Hoist RegExp
- **Platform:** React/Next.js
- **Description:** Don't create RegExp inside render - hoist or memoize
- **Do:** Hoist RegExp to module scope
- **Don't:** Create RegExp every render
- **Code Example Good:** const EMAIL_RE = /^[^@]+@[^@]+$/; function validate() { EMAIL_RE.test(x) }
- **Code Example Bad:** function C() { const re = new RegExp(pattern); re.test(x) }
- **Severity:** Low-Medium

### Result 5
- **Category:** Advanced
- **Issue:** Latest Value Refs
- **Platform:** React/Next.js
- **Description:** Use refs only when a latest value must be read without causing a render
- **Do:** Synchronize the ref after commit and read current from asynchronous callbacks
- **Don't:** Mutate ref.current during render or use refs to bypass reactive dependencies
- **Code Example Good:** const valueRef = useRef(value); useEffect(() => { valueRef.current = value }, [value]); setTimeout(() => use(valueRef.current), 0)
- **Code Example Bad:** valueRef.current = value // render-phase mutation
- **Severity:** Low

