# Orbit Java Calculator: Complete Source Guide

This guide covers **only the Java part** of Orbit. The Java source file is `backend/java/CalculatorServer.java`. It contains a small HTTP server, two API routes, JSON request/response handling, and a hand-written mathematical expression parser. The page and its styling are outside the scope of this guide.

## What the Java program does

When launched, the program listens on the loopback interface at port `8082` by default. It exposes:

| Route | Purpose |
| --- | --- |
| `GET /api/health` | Returns a small JSON health response. The handler currently does not restrict the HTTP method. |
| `POST /api/evaluate` | Reads an expression and angle mode from a JSON-shaped request body, parses the expression, and returns a numeric result or an error. Other methods receive HTTP 405. |

Evaluation is performed in Java with `double` values. The parser is a recursive-descent parser: each method recognizes one level of the expression grammar and calls the next tighter level. It does not evaluate input using JavaScript, `eval`, or a shell.

## Reading the source line by line

Line numbers below refer to `backend/java/CalculatorServer.java` as it was read while preparing this guide. Blank lines are called out because they separate logical sections but do not execute.

### Imports and class declaration

**Line 1 — `import com.sun.net.httpserver.HttpExchange;`**

Imports the JDK HTTP exchange type. An `HttpExchange` represents one request and its response: it provides the request method, request headers/body, response headers, response status, and response body. Each route handler receives an exchange object.

**Line 2 — `import com.sun.net.httpserver.HttpServer;`**

Imports the lightweight HTTP server included in the JDK's `jdk.httpserver` module. This project uses it instead of a larger web framework. `HttpServer` accepts a socket connection, routes requests to registered contexts, and dispatches those requests to handler code.

**Line 3 — `import java.io.*;`**

Imports the public types in `java.io` used in this file. In particular, `ByteArrayOutputStream` buffers the request body, and `IOException` appears in method signatures because reading a request or writing a response can fail. A wildcard import is convenient here, though explicit imports can make dependencies easier to scan.

**Line 4 — `import java.net.InetSocketAddress;`**

Imports the network address value used to tell `HttpServer` which interface and port to bind to. The address is constructed in `main` on line 14.

**Line 5 — `import java.nio.charset.StandardCharsets;`**

Imports named, standard character encodings. The server uses UTF-8 to turn request bytes into Java characters and response characters back into bytes. Explicitly choosing UTF-8 avoids relying on whichever default encoding happens to be configured on the computer.

**Line 6 — `import java.util.concurrent.Executors;`**

Imports the factory class used to create a fixed-size worker thread pool. The pool is assigned to the HTTP server on line 17.

**Line 7 — `import java.util.regex.Matcher;`**

Imports a regular-expression matcher. A `Matcher` applies a compiled pattern to text, finds a match, and exposes capture groups. The request handler uses it to find the expression and angle mode inside the incoming body.

**Line 8 — `import java.util.regex.Pattern;`**

Imports the compiled regular-expression type. A `Pattern` is reusable matching logic; calling `matcher(body)` makes a `Matcher` that searches a particular request string.

**Line 9 — blank line.**

Separates library imports from the class. It has no runtime behavior.

**Line 10 — `/** Pure Java 8 calculator API. The browser is only a presentation layer. */`**

This is a Javadoc comment: a documentation comment attached to the following class. It describes the architectural intent. The mathematical evaluation and HTTP API are implemented in Java, and the source uses APIs and language features that can be compiled for Java 8. The comment does not itself enforce that Java version; the build command's `--release 8` flag does that.

**Line 11 — `public final class CalculatorServer {`**

Declares the public top-level class. `public` makes the class accessible to the Java launcher and other code. `final` prevents another class from extending it; there is no need for subclass-based customization here. The opening brace begins the class body, which contains `main`, the HTTP handlers, and the nested parser.

### Starting the HTTP server

**Line 12 — `public static void main(String[] args) throws Exception {`**

Declares Java's program entry point.

- `public`: the launcher must be able to call it.
- `static`: it belongs to the class, so a `CalculatorServer` object does not have to be created first.
- `void`: it does not return a value to the caller.
- `String[] args`: command-line arguments passed after the class name.
- `throws Exception`: checked exceptions are allowed to propagate to the launcher. This keeps startup code short, but it is broad: a production service would usually catch and report specific startup failures.

**Line 13 — `int port = args.length == 0 ? 8082 : Integer.parseInt(args[0]);`**

Selects the listening port. If there are no command-line arguments, the ternary expression chooses `8082`. Otherwise it converts the first argument from text to an integer. For example, launching with `CalculatorServer 9090` selects port `9090`.

`args.length == 0` is the condition; the expression before `:` is selected when it is true, and the expression after `:` when it is false. `Integer.parseInt` throws `NumberFormatException` for a nonnumeric port. This line does not validate the legal TCP port range; `HttpServer` will report an invalid address during startup.

**Line 14 — `HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);`**

Creates the server and binds it to the IPv4 loopback address, `127.0.0.1`, at the selected port. Binding to loopback makes the API local to the same machine rather than exposing it on the machine's network interfaces.

The final `0` is the backlog hint for pending connections waiting to be accepted. Zero asks the system to choose a default. The returned `HttpServer` object is stored in `server` so routes, an executor, and the start operation can be configured.

**Line 15 — `server.createContext("/api/health", e -> respond(e, 200, "{\"status\":\"ok\",\"engine\":\"Java 8\"}"));`**

Registers a context (route prefix) at `/api/health`. When a request matches, the server calls the lambda handler. Its parameter `e` is the request's `HttpExchange`; the lambda passes it to `respond` with HTTP status `200` and a JSON response body.

The backslashes escape double quotation marks inside the Java string literal. The actual response text is `{"status":"ok","engine":"Java 8"}` as JSON (without the Java source's escaping). This handler reports that the process can answer requests. It does not test expression parsing, validate a method, or prove that a browser can reach the service through a proxy.

**Line 16 — `server.createContext("/api/evaluate", CalculatorServer::evaluate);`**

Registers the evaluation route. `CalculatorServer::evaluate` is a method reference: it supplies the existing static `evaluate(HttpExchange)` method as the route handler. It is equivalent in purpose to a lambda that calls `evaluate(e)`.

**Line 17 — `server.setExecutor(Executors.newFixedThreadPool(4));`**

Assigns a worker pool to handle requests. The fixed pool allows up to four handler tasks to run at once, avoiding the need to process every request sequentially on a single worker. If all four workers are occupied, additional tasks wait in the executor's queue.

Four workers is a simple local-development choice rather than a measured capacity target. This source does not retain the executor in a named field or install a shutdown hook, so it also has no explicit graceful-shutdown procedure.

**Line 18 — `server.start();`**

Starts accepting connections. Context registration and executor configuration happen first so the server is ready with its routes and worker policy when it begins serving.

**Line 19 — `System.out.println("Orbit Java calculator API listening on http://localhost:" + port);`**

Prints a startup message to standard output. The `+` concatenates the port number into the string. This is informational logging, not a health check or an HTTP response. The server is bound to `127.0.0.1`; `localhost` ordinarily resolves to a loopback address on the same machine.

**Line 20 — `}`**

Closes the `main` method. The `HttpServer` continues serving after `main` reaches this point because its server/executor threads keep the process active.

### Handling an evaluation request

**Line 21 — `private static void evaluate(HttpExchange e) throws IOException {`**

Declares the request handler used by `/api/evaluate`.

- `private`: only this class can call the method directly; the server can still receive it through the method reference created inside the class.
- `static`: it needs no `CalculatorServer` instance.
- `void`: it sends a response instead of returning a value.
- `HttpExchange e`: the request/response object.
- `throws IOException`: reading the request body can fail. Response-writing I/O is also handled by `respond`, which declares the same checked exception.

**Line 22 — `if (!"POST".equals(e.getRequestMethod())) { respond(e,405,"{\"error\":\"POST required\"}"); return; }`**

Rejects methods other than `POST`. Calling `.equals` on the constant string is a null-safe comparison pattern: it avoids a possible null dereference if the value being compared were null. `!` negates the comparison.

For a rejected method, the handler sends status `405` (Method Not Allowed) with a JSON error, then `return` exits the method so the request is not parsed or evaluated. The health route on line 15 does not have a matching method check.

**Line 23 — `ByteArrayOutputStream buffer = new ByteArrayOutputStream();`**

Creates an in-memory byte buffer for the request body. The request arrives as bytes, so it is first collected in binary form and decoded as UTF-8 later. `ByteArrayOutputStream` grows as bytes are appended and exposes the accumulated bytes with `toByteArray()`.

**Line 24 — `byte[] chunk = new byte[2048]; int count;`**

Creates a reusable 2,048-byte read buffer and declares a variable for the number of bytes returned by each read. Reading in chunks avoids needing to know the body size in advance.

**Line 25 — `while ((count = e.getRequestBody().read(chunk)) != -1) buffer.write(chunk, 0, count);`**

Repeatedly reads request bytes into `chunk` until the stream returns `-1`, which means end-of-stream. Each successful read assigns the byte count to `count`; `buffer.write(chunk, 0, count)` appends only the bytes that were actually read, starting at index zero.

The input stream is read to its end before parsing. There is no maximum request-body size in this source, so a very large request can consume memory. A hardened server should impose a body limit and should structure stream cleanup explicitly (for example, with try-with-resources where appropriate).

**Line 26 — `String body = new String(buffer.toByteArray(), StandardCharsets.UTF_8);`**

Copies the accumulated bytes into a byte array and decodes those bytes into a Java `String` using UTF-8. The resulting `body` is the text searched by the two regular expressions below.

**Line 27 — expression matcher.**

```java
Matcher em = Pattern.compile("\\\"expression\\\"\\s*:\\s*\\\"((?:\\\\.|[^\\\"\\\\])*)\\\"").matcher(body);
```

Compiles a regular expression and creates a matcher over `body`. In less heavily escaped terms, the pattern looks for a quoted key named `expression`, optional whitespace, a colon, optional whitespace, and then a quoted string value. The outer capture group `(...)` captures the string's contents. The inner `(?:...)` is a non-capturing group used to describe either an escaped character (`\\.` at the regex level) or a character that is neither a quote nor a backslash.

Java string literals and regular expressions both use backslashes, so the source has multiple layers of escaping. This is a small hand-written JSON-field extractor, not a complete JSON parser. It does not fully validate JSON syntax or implement all JSON escape rules (for example, Unicode escapes and every legal control-character case). A JSON library would be more robust if the request format grows.

**Line 28 — angle-mode matcher.**

```java
Matcher am = Pattern.compile("\\\"angleMode\\\"\\s*:\\s*\\\"(DEG|RAD|GRAD)\\\"").matcher(body);
```

Builds a matcher for a quoted `angleMode` field whose value is exactly one of `DEG`, `RAD`, or `GRAD`. The parentheses capture the selected alternative. The alternation operator `|` means “or.” Since the alternatives contain only uppercase letters, the value is case-sensitive.

**Line 29 — `try {`**

Begins a block whose runtime failures are converted into HTTP 400 JSON errors by line 36. This makes expected expression/validation failures return a client-facing error rather than an uncaught runtime exception. It does not catch checked `IOException` from reading or writing the exchange.

**Line 30 — `if (!em.find()) throw new IllegalArgumentException("Enter an expression");`**

Searches the body for an expression field. `find()` scans until it finds a match, unlike `matches()`, which would require the entire body to match the pattern. If there is no match, the handler throws `IllegalArgumentException` with a user-readable message. That exception is caught on line 36.

An empty string can still match this regular expression; the parser then reports its own “expected” error. This check establishes that a matching field exists, not that its value is mathematically valid.

**Line 31 — `String expression = em.group(1).replace("\\\"", "\"").replace("\\\\", "\\");`**

Reads capture group 1 (the expression text inside the JSON quotation marks) and performs two replacements:

1. `replace("\\\"", "\"")` changes an escaped quote sequence into a plain quotation mark.
2. `replace("\\\\", "\\")` changes a doubled backslash into a single backslash.

These replacements cover common escapes relevant to simple expression input, but they are not a general JSON string decoder. The actual regular-expression capture plus chained replacements should not be treated as equivalent to parsing arbitrary JSON correctly.

**Line 32 — `String mode = am.find() ? am.group(1) : "DEG";`**

Looks for an angle-mode field. If it matches, the captured mode is used. If it is missing or does not have one of the accepted exact values, the code defaults to `DEG`. Thus malformed or lowercase mode text does not produce a dedicated input error; it silently selects degrees.

**Line 33 — `double value = new Parser(expression, mode).parse();`**

Creates a new parser for this one expression and angle mode, then asks it to parse and evaluate the expression. A fresh parser means its character cursor starts at the beginning for each request. The `parse()` result is stored as a `double`.

**Line 34 — `if (Double.isNaN(value) || Double.isInfinite(value)) throw new IllegalArgumentException("Result is undefined");`**

Rejects IEEE-754 non-finite values before returning JSON. `NaN` can result from invalid floating-point operations such as a square root of a negative number; infinity can result from division by zero or overflow. JSON has no standard numeric tokens for these values, so the server turns them into a regular client error.

The `||` operator means either condition is sufficient to throw. Both checks are needed because `NaN` and positive/negative infinity are different special values.

**Line 35 — `respond(e,200,"{\"result\":"+Double.toString(value)+"}");`**

Builds a JSON response with status `200` and a numeric `result` property. `Double.toString(value)` produces a decimal representation; it is inserted without quotation marks so JSON sees a number rather than a string. The earlier finite-value check keeps `NaN` and `Infinity` out of the body.

**Line 36 — `} catch (RuntimeException ex) { respond(e,400,"{\"error\":\""+json(ex.getMessage())+"\"}"); }`**

Closes the `try` and catches runtime exceptions thrown while locating fields, parsing the expression, or validating the result. It sends status `400` (Bad Request) with the exception message escaped for JSON by `json`.

This handler intentionally returns a client error for bad expressions. It catches `RuntimeException`, which includes `IllegalArgumentException`, but it does not catch every possible `Throwable` (and should not attempt to hide fatal JVM errors). If response I/O itself fails inside this catch, `IOException` can still propagate from `evaluate`.

**Line 37 — `}`**

Closes the `evaluate` method.

### JSON escaping and HTTP responses

**Line 38 — `private static String json(String s) { return s == null ? "Calculation error" : s.replace("\\","\\\\").replace("\"","\\\""); }`**

Provides a small JSON-string escaping helper for error messages. If the source message is null, it substitutes `Calculation error`. Otherwise it first doubles backslashes and then escapes quotation marks. The order matters: escaping backslashes first avoids accidentally re-escaping backslashes that are inserted for quotes.

This helper handles the two characters likely to break the error string built on line 36. It is not a complete JSON serializer: it does not encode every control character such as newlines. A serializer from a JSON library should be used for arbitrary strings.

**Line 39 — `private static void respond(HttpExchange e, int status, String body) throws IOException {`**

Declares the shared response-writing method. It accepts the exchange, HTTP status code, and response body text. It can throw `IOException` because network output can fail.

**Line 40 — `byte[] bytes=body.getBytes(StandardCharsets.UTF_8); e.getResponseHeaders().set("Content-Type","application/json; charset=utf-8");`**

Converts the response body string to UTF-8 bytes. HTTP response bodies are byte streams, so the chosen encoding must agree with the declared content type. The second statement sets `Content-Type` so clients know the body is JSON encoded as UTF-8.

**Line 41 — `e.getResponseHeaders().set("Access-Control-Allow-Origin","*"); e.sendResponseHeaders(status,bytes.length); e.getResponseBody().write(bytes); e.close();`**

Performs the response in order:

1. Adds `Access-Control-Allow-Origin: *`, allowing browser code from any origin to make cross-origin requests to this local API. This is permissive. For a service with exposure beyond a controlled local development environment, restrict allowed origins and consider the broader security policy.
2. Sends the HTTP status and exact byte length. Supplying the byte count matters because it is the encoded response length, not necessarily the number of Java characters.
3. Writes the UTF-8 response bytes.
4. Closes the exchange, which completes/releases the request-response exchange resources.

There is no explicit `OPTIONS` preflight handler or additional CORS header configuration in this method.

**Line 42 — `}`**

Closes `respond`.

### Parser state and setup

**Line 43 — `static final class Parser {`**

Declares a nested parser class. `static` means the parser does not need an instance of `CalculatorServer` to exist. `final` prevents subclassing. It has package-private visibility because there is no `public` or `private` modifier; it can be used by code in the same package but is not exposed as a public API type.

**Line 44 — `final String s, mode; int p;`**

Declares the parser's state:

- `s` is the normalized expression string.
- `mode` is the angle mode.
- `p` is the current character position, or cursor, in `s`.

`final` prevents reassignment of the two string references after construction. The string contents are immutable anyway. `p` is intentionally mutable: parser methods advance it as they consume tokens. Java initializes the integer field to zero, so the cursor starts at the first character.

**Line 45 — `Parser(String s,String mode){this.s=s.replace("π","pi").replace("×","*").replace("÷","/").replace("−","-");this.mode=mode;}`**

Defines the constructor and normalizes a few human-friendly symbols before parsing:

- `π` becomes the identifier `pi`.
- `×` becomes `*`.
- `÷` becomes `/`.
- the Unicode minus `−` becomes the ASCII minus `-`.

Each `replace` returns a new string; the chained calls pass each result to the next replacement. `this.s` refers to the field, while the unqualified `s` on the right refers to the constructor parameter. `this.mode=mode` stores the provided mode. The constructor does not validate `mode`; the request handler normally limits it using the regular expression and default on line 32.

### Expression grammar and precedence

The parser methods form this precedence ladder, from loosest to tightest:

```text
add       +  -
mul       *  /  %
unary     prefix +  -
power     ^
atom      numbers, constants, parentheses, function calls
post      postfix factorial !
```

The call flow starts at `parse()`, then moves down to `add()`, `mul()`, `unary()`, `power()`, and `atom()`. That structure is what gives multiplication tighter binding than addition, and power tighter binding than a leading unary sign. The loops in `add` and `mul` make those binary operators left-associative. The recursive call on the right side of `^` makes exponentiation right-associative.

**Line 46 — `double parse(){double v=add();ws();if(p<s.length())fail("Unexpected character: "+s.charAt(p));return v;}`**

This is the parser's public-to-the-nested-class entry point.

1. `add()` parses the full expression according to the lowest precedence level.
2. `ws()` skips any trailing whitespace.
3. If `p` is still less than the string length, some input was not consumed. The parser reports the next unconsumed character as an unexpected character.
4. If every character was consumed, the computed value `v` is returned.

The final cursor check prevents a valid prefix from being accepted while silently ignoring a suffix. For example, `2abc` cannot be accepted as just `2`.

**Line 47 — `double add(){double v=mul();while(true){ws();if(take('+'))v+=mul();else if(take('-'))v-=mul();else return v;}}`**

Parses addition and subtraction. It first obtains a multiplication-level value. It then repeatedly skips whitespace and checks for `+` or `-`. When found, it parses the next multiplication-level value and updates the running result. If neither operator is present, it returns.

Because each right operand is parsed in the loop and immediately applied to `v`, addition and subtraction are left-associative: `10 - 3 - 2` is `(10 - 3) - 2`, which is `5`. The call to `mul()` ensures that `2 + 3 * 4` becomes `2 + (3 * 4)`.

**Line 48 — `double mul(){double v=unary();while(true){ws();if(take('*'))v*=unary();else if(take('/'))v/=unary();else if(take('%'))v%=unary();else return v;}}`**

Parses multiplication, division, and remainder. It follows the same loop pattern as `add`, but each operand comes from `unary()`, so those operators bind more tightly than addition/subtraction.

`v *= x`, `v /= x`, and `v %= x` are compound assignments equivalent to `v = v * x`, `v = v / x`, and `v = v % x`. These operators are left-associative. Division and remainder use Java `double` semantics; zero divisors can create `Infinity` or `NaN`, which are rejected after the whole expression is evaluated on line 34.

**Line 49 — `double unary(){ws();if(take('+'))return unary();if(take('-'))return -unary();return power();}`**

Parses an optional leading sign. It first skips whitespace. A leading `+` is consumed and parsing recurses, effectively ignoring the positive sign. A leading `-` is consumed and the result of recursively parsing the next unary expression is negated. If there is no prefix sign, parsing continues to `power()`.

The recursion accepts repeated signs such as `--3` (which evaluates to `3`). It also means `-2^2` parses as `-(2^2)`, yielding `-4`, while `(-2)^2` yields `4`. A minus sign on the right of exponentiation is supported because `power` calls `unary` for its exponent.

**Line 50 — `double power(){double a=atom();ws();if(take('^'))return Math.pow(a,unary());return a;}`**

Parses an atom and optionally one exponent operator. If `^` is present, the right-hand exponent is parsed with `unary()` and the result is computed using `Math.pow`.

The recursive path through `unary()` and back into `power()` makes chains right-associative: `2^3^2` means `2^(3^2)`, yielding `512`. The right operand can be negative, as in `2^-2`. `Math.pow` follows Java floating-point rules, so some inputs produce `NaN` or infinity; line 34 rejects such final values.

### Atoms, constants, and functions

**Line 51 — `double atom(){ ... }`**

This is the longest physical source line. It recognizes parenthesized expressions, numeric literals, constants, the `rand` value, and function calls. Its behavior is explained in execution order below. The fragments shown are from this single source line, split across display lines for readability.

```java
double atom(){
  ws();
  if(take('(')){
    double v=add(); ws();
    if(!take(')'))fail("Missing )");
    return post(v);
  }
  if(p<s.length()&&(Character.isDigit(s.charAt(p))||s.charAt(p)=='.'))return post(number());
  String id=identifier();
  if(id.isEmpty())fail("Expected a number or function");
  if(id.equals("pi"))return post(Math.PI);
  if(id.equals("e"))return post(Math.E);
  if(id.equals("ans"))return post(0);
  if(id.equals("rand"))return post(Math.random());
  ws();
  if(!take('('))fail("Function needs parentheses");
  double x=add(), y=0; ws();
  boolean pair=take(',');
  if(pair)y=add();
  ws();
  if(!take(')'))fail("Missing )");
  double r;
  switch(id){ ... }
  return post(r);
}
```

The explanatory formatting above does not change the code's logic:

1. **Whitespace:** `ws()` advances past spaces before deciding what token begins here.
2. **Parentheses:** if the next character is `(`, `add()` parses a complete inner expression. The parser then requires a closing `)`. The result is passed to `post`, so factorial can follow a parenthesized expression, as in `(3+2)!`.
3. **Numbers:** if the next character is a digit or `.`, `number()` reads a numeric literal. The result is passed through `post`, allowing a literal factorial such as `5!`.
4. **Identifier:** otherwise, `identifier()` reads a sequence of letters and lowercases it. An empty identifier means the parser found neither a number, parenthesis, nor name, so it reports “Expected a number or function.”
5. **Constants:** `pi` returns `Math.PI`, and `e` returns `Math.E`. Each passes through `post`, meaning `pi!` or `e!` is treated as factorial of the corresponding numeric value and will fail the whole-number factorial check.
6. **`ans`:** returns zero in this Java parser. The browser normally substitutes its remembered answer into the expression before sending it, but a direct API caller who sends the identifier `ans` gets zero. The Java server has no session or per-user answer memory.
7. **`rand`:** returns `Math.random()`, a pseudorandom `double` in the range `[0.0, 1.0)`. This spelling is a bare value (`rand`), not a function call (`rand()`).
8. **Function syntax:** after the built-in names above, the parser requires `(`. It parses the first argument into `x`. `y` starts at zero. If a comma is present, it parses a second argument into `y` and records `pair=true`. It then requires the closing `)`.
9. **Dispatch:** a `switch` selects a function by its lowercase identifier. The switch stores the result in `r`. The final `post(r)` allows factorial after a function call, such as `sqrt(9)!`.

Function cases inside the switch, in source order:

| Case | Java operation | Notes |
| --- | --- | --- |
| `sin` | `Math.sin(angle(x))` | Converts the argument from selected angle units to radians, since Java's trig methods use radians. |
| `cos` | `Math.cos(angle(x))` | Same angle conversion as `sin`. |
| `tan` | `Math.tan(angle(x))` | Same angle conversion; near vertical asymptotes floating-point values can be very large. |
| `asin` | `unangle(Math.asin(x))` | Inverse sine returns radians from Java, then converts to the selected unit. Inputs outside `[-1,1]` produce `NaN`, later rejected. |
| `acos` | `unangle(Math.acos(x))` | Inverse cosine with the same domain and output-unit behavior. |
| `atan` | `unangle(Math.atan(x))` | Inverse tangent with output converted to selected units. |
| `sqrt` | `Math.sqrt(x)` | Square root. Negative input produces `NaN`. |
| `cbrt` | `Math.cbrt(x)` | Cube root; unlike square root, negative inputs are valid. |
| `ln` | `Math.log(x)` | Natural logarithm. Zero and negative values result in non-finite output. |
| `log` | `Math.log10(x)` | Base-10 logarithm. |
| `abs` | `Math.abs(x)` | Absolute value. |
| `exp` | `Math.exp(x)` | Computes e to the power `x`. Large values may overflow to infinity. |
| `floor` | `Math.floor(x)` | Greatest integer-valued `double` less than or equal to `x`. |
| `ceil` | `Math.ceil(x)` | Least integer-valued `double` greater than or equal to `x`. |
| `round` | `Math.rint(x)` | Rounds to the nearest integer-valued `double`; ties go to the even integer. This is not the same tie rule as `Math.round`. |
| `sinh` | `Math.sinh(x)` | Hyperbolic sine. |
| `cosh` | `Math.cosh(x)` | Hyperbolic cosine. |
| `tanh` | `Math.tanh(x)` | Hyperbolic tangent. |
| `min` | `Math.min(x,y)` | Requires a comma and two arguments; otherwise `fail` throws an error. |
| `max` | `Math.max(x,y)` | Requires a comma and two arguments. |
| `pow` | `Math.pow(x,y)` | Requires a comma and two arguments; computes `x` raised to `y`. The `^` operator is also available. |
| `default` | `fail("Unknown function: "+id)` | Reports an unrecognized name. The following `return 0` is present to satisfy Java's definite-return analysis; `fail` always throws at runtime. |

The parser does not implement implicit multiplication. For example, use `2*pi` rather than `2pi`, and `2*(3+4)` rather than `2(3+4)`. Function arguments are parsed with `add()`, so commas separate supported two-argument calls, while nested function calls and parenthesized expressions can be used inside an argument.

### Postfix factorial and angle conversion

**Line 52 — `double post(double v){ws();while(take('!')){if(v<0||v!=Math.floor(v)||v>170)fail("Factorial needs a whole number from 0 to 170");double r=1;for(int i=2;i<=v;i++)r*=i;v=r;}return v;}`**

Handles zero or more postfix factorial operators.

1. It skips spaces before checking for `!`.
2. The `while` permits repeated factorials syntactically (`3!!` means factorial of 3, then factorial of 6, which quickly exceeds the supported range).
3. A factorial is accepted only when the current value is nonnegative, exactly integral (`v == Math.floor(v)`), and no greater than 170. The lower bound includes zero, and `0!` is correctly initialized to 1 because the loop does not run.
4. `r` is initialized to 1. The `for` loop multiplies all integers from 2 through `v`, inclusive. The loop counter `i` is an `int`; the upper bound is small enough for it.
5. The result becomes the input to the next `!`, if one follows. Finally, the current value is returned.

The limit of 170 keeps factorial in finite `double` range (`170!` is finite, while `171!` overflows). Factorials are only defined here for nonnegative whole numbers, so a decimal such as `3.5!` is rejected.

**Line 53 — `double angle(double x){return mode.equals("DEG")?Math.toRadians(x):mode.equals("GRAD")?x*Math.PI/200:x;}`**

Converts an input angle to radians for Java's trigonometric functions. Degrees use `Math.toRadians`. Grads (also called gradians) use `x * π / 200`, because 400 grads make a full turn (`2π` radians). The final `x` branch is radians: it is returned unchanged.

The nested ternary is read from left to right as: if mode is `DEG`, convert degrees; otherwise if it is `GRAD`, convert grads; otherwise treat it as radians. The request handler's mode validation/default normally makes the final branch `RAD`.

**Line 54 — `double unangle(double x){return mode.equals("DEG")?Math.toDegrees(x):mode.equals("GRAD")?x*200/Math.PI:x;}`**

Converts an angle returned in radians by inverse trigonometric functions into the user's selected units. `Math.toDegrees` handles degrees. For grads, the conversion is `radians * 200 / π`. The final branch leaves radians unchanged.

### Reading number and identifier tokens

**Line 55 — `double number(){ ... }`**

Reads a numeric literal beginning at the current cursor. This is also one physical source line, shown wrapped here for explanation:

```java
double number(){
  int start=p;
  while(p<s.length()&&(Character.isDigit(s.charAt(p))||s.charAt(p)=='.'))p++;
  if(p<s.length()&&(s.charAt(p)=='e'||s.charAt(p)=='E')){
    p++;
    if(p<s.length()&&(s.charAt(p)=='+'||s.charAt(p)=='-'))p++;
    while(p<s.length()&&Character.isDigit(s.charAt(p)))p++;
  }
  try{return Double.parseDouble(s.substring(start,p));}
  catch(Exception ex){fail("Invalid number");return 0;}
}
```

`start` remembers the first character index. The first loop accepts digits and decimal points, allowing ordinary forms such as `12`, `12.5`, `.5`, and `12.`. It does not itself enforce at most one decimal point; `Double.parseDouble` performs the final validation, so `1.2.3` becomes “Invalid number.”

The optional exponent portion accepts `e` or `E`, then an optional sign, then zero or more digits. `Double.parseDouble` rejects incomplete forms such as `1e` or `1e+`. `substring(start,p)` extracts exactly the token after the cursor has advanced over its characters.

The `catch(Exception ex)` is broader than necessary for this conversion; it catches the parse failure and calls `fail`. `return 0` is unreachable in normal operation because `fail` throws, but Java's compiler needs a return value after the catch branch. Exponent notation is supported, for example `1.25e3`.

**Line 56 — `String identifier(){ws();int st=p;while(p<s.length()&&Character.isLetter(s.charAt(p)))p++;return s.substring(st,p).toLowerCase();}`**

Skips whitespace, records the starting cursor, and advances while the current character is a letter. It returns the substring in lowercase, making function and constant names case-insensitive (`SIN`, `Sin`, and `sin` all become `sin`). The implementation recognizes sequences of letters only: identifiers cannot contain digits or underscores.

**Line 57 — helper methods.**

```java
void ws(){while(p<s.length()&&Character.isWhitespace(s.charAt(p)))p++;}
boolean take(char c){if(p<s.length()&&s.charAt(p)==c){p++;return true;}return false;}
void fail(String m){throw new IllegalArgumentException(m);}
```

These three small methods are written on one source line:

- `ws()` repeatedly advances over whitespace while the cursor is in bounds. It supports spaces between tokens and at the beginning/end of an expression.
- `take(c)` checks whether the current character equals `c`. It advances one position and returns `true` when it matches. If it does not match or the cursor is already at the end, it returns `false` without moving the cursor. Parser methods use this to consume punctuation and operators.
- `fail(m)` throws `IllegalArgumentException` with the supplied message. It is the common parser-error path, and the evaluation handler turns it into a JSON error response.

**Line 58 — `}`**

Closes the nested `Parser` class.

**Line 59 — `}`**

Closes the outer `CalculatorServer` class. These braces complete the Java compilation unit; there is no code after the class.

## How a calculation travels through the code

For a request body such as:

```json
{"expression":"sin(30) + 2^2 * 2","angleMode":"DEG"}
```

the runtime path is:

1. `HttpServer` routes `/api/evaluate` to `evaluate` (lines 16 and 21).
2. The method requires `POST` (line 22), reads bytes until end-of-stream (lines 23–25), and decodes UTF-8 (line 26).
3. The regular expressions capture the expression and unit (lines 27–32).
4. A new `Parser` normalizes symbols and starts with cursor `p = 0` (lines 33, 44–45).
5. `parse → add → mul → unary → power → atom` consumes tokens according to precedence (lines 46–51).
6. `sin(30)` converts 30 degrees to radians before calling `Math.sin`; `2^2` is calculated before it is multiplied by 2; multiplication is completed before the outer addition (lines 47–50 and 53).
7. The finite result is serialized as a JSON number (lines 34–35), then UTF-8 encoded and sent with HTTP 200 (lines 39–41).

For invalid input, parser helpers throw `IllegalArgumentException`. The catch block turns the message into an HTTP 400 JSON response (lines 29–36).

## Operator precedence examples

| Expression | How the parser groups it | Result |
| --- | --- | ---: |
| `2 + 3 * 4` | `2 + (3 * 4)` | `14` |
| `10 - 3 - 2` | `(10 - 3) - 2` | `5` |
| `2^3^2` | `2^(3^2)` | `512` |
| `-2^2` | `-(2^2)` | `-4` |
| `(-2)^2` | `(-2)^2` | `4` |
| `2^-2` | `2^(-2)` | `0.25` |
| `(2 + 3)!` | `5!` | `120` |

## Important implementation boundaries

- **Numeric model:** every parsed numeric value is a Java `double`, following IEEE-754 floating-point behavior. Results can have rounding artifacts; this is not arbitrary-precision decimal arithmetic.
- **Expression scope:** supported tokens are numeric literals (including exponent notation), parentheses, the implemented operators, constants, and the function names in line 51. There is no implicit multiplication, variable assignment, or general-purpose programming language.
- **Answer state:** the server is stateless between requests. The parser's `ans` token returns zero; any remembered previous answer must be substituted by the caller before sending the request.
- **Randomness:** `rand` uses `Math.random()` and is a pseudorandom value in `[0,1)`. It is not a cryptographic random source.
- **Request parsing:** regular expressions and string replacements are only a narrow JSON-field reader. They are not suitable for arbitrary JSON payloads. A real JSON parser would correctly handle escaping, malformed documents, and field types.
- **Request size:** the complete body is buffered in memory with no size limit. A request-size cap would be important for a server exposed beyond trusted local use.
- **CORS:** the response helper permits all origins. That is convenient during local development but is broader than necessary for a controlled deployment.
- **Network scope:** binding to `127.0.0.1` limits the listener to local-machine connections. Changing the bind address changes who can attempt to reach this API and should be a deliberate deployment decision.
- **Errors:** expected parse/calculation problems become HTTP 400 responses. A method mismatch becomes HTTP 405. I/O and startup failures can still propagate as exceptions.
- **Concurrency and lifecycle:** the server uses four worker threads and has no explicit shutdown hook, request timeout policy, or graceful-stop endpoint.

## Java concepts used in this file

- **Classes and methods:** `CalculatorServer`, its static entry point and handlers, and its nested `Parser` group related behavior.
- **Access modifiers:** `public`, `private`, and package-private visibility control which code can use each declaration.
- **`static` and `final`:** static methods need no instance; final fields cannot be reassigned; a final class cannot be subclassed.
- **Exceptions:** `throws IOException` exposes checked I/O failure to the caller, while `IllegalArgumentException` is used for invalid requests and expressions.
- **Lambdas and method references:** line 15 uses a lambda handler; line 16 uses a method reference.
- **Ternary expressions:** lines 13, 32, 38, 53, and 54 select a value based on a condition.
- **Regular expressions:** patterns capture fields and use whitespace, grouping, character classes, and alternation.
- **Mutable parser cursor:** `p` is shared by recursive parser methods and advances as tokens are consumed.
- **Recursion:** unary signs and nested parentheses/functions call parsing methods again, allowing nested mathematical structure.
- **Operator precedence:** the separate parser methods encode binding strength directly in the call hierarchy.
- **Floating-point math:** `Math` supplies standard trigonometric, logarithmic, rounding, and power functions.
- **HTTP and byte streams:** requests and responses are handled as streams of bytes, with explicit UTF-8 conversion at the boundary.

