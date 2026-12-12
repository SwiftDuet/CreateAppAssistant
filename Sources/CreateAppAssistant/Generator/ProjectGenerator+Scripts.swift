extension ProjectGenerator {
    /// The scripts, in Python 3, and their `README.md`.
    func scripts() -> [GeneratedFile] {
        var scripts: [GeneratedFile] = [
            GeneratedFile("Scripts/README.md", scriptsReadme),
            GeneratedFile("Scripts/Run.py", runScript, isExecutable: true),
            GeneratedFile("Scripts/Gen.py", genScript, isExecutable: true),
            GeneratedFile("Scripts/HotGen.py", hotGenScript, isExecutable: true),
            GeneratedFile("Scripts/Distribute.py", distributeScript, isExecutable: true),
        ]
        if choices.usesVite {
            scripts.append(GeneratedFile("Scripts/BuildFrontend.py", buildFrontendScript, isExecutable: true))
            scripts.append(GeneratedFile("Scripts/HotRunFrontend.py", hotRunFrontendScript, isExecutable: true))
        }
        if choices.isHotReloadable {
            scripts.append(GeneratedFile("Scripts/HotRun.py", hotRunScript, isExecutable: true))
        }
        if choices.swiftFormat {
            scripts.append(GeneratedFile("Scripts/Format.py", formatScript, isExecutable: true))
        }
        if choices.installsTools {
            scripts.append(GeneratedFile("Scripts/InstallTools.py", installToolsScript, isExecutable: true))
        }
        return scripts
    }

    // MARK: Pieces

    /// A list of Python, with each string in double quotes.
    private static func python(_ items: [String]) -> String {
        "[" + items.map { Text.quoted($0) }.joined(separator: ", ") + "]"
    }

    /// The start of every script: the shebang, the docstring and the imports.
    private func header(_ docstring: String, imports: [String]) -> String {
        // An indented paragraph, such as a command line, stays as it is; the others are wrapped, leaving room for the
        // quotes that open the docstring.
        let paragraphs = docstring.components(separatedBy: "\n\n").map {
            $0.hasPrefix(" ") ? $0 : Text.wrap($0, width: Text.width - 3).joined(separator: "\n")
        }
        var text = paragraphs.joined(separator: "\n\n")
        text = text.contains("\n") ? "\"\"\"" + text + "\n\"\"\"" : "\"\"\"" + text + "\"\"\""
        let modules = (imports + ["os", "subprocess", "sys"]).sorted()
        return "#!/usr/bin/env python3\n" + text + "\n\n" + modules.map { "import \($0)" }.joined(separator: "\n")
            + "\nfrom pathlib import Path\n"
    }

    /// What every script does first: it moves to the project's root, and puts `Binaries` first on the `PATH`.
    private var prelude: String {
        var text = """
        
        # The scripts work from the project's root, wherever they're started from.
        root = Path(__file__).resolve().parent.parent
        os.chdir(root)
        
        """
        if choices.installsTools {
            text += """
            # SwiftDuet's tools are looked for in Binaries first, where Scripts/InstallTools.py builds them, and then on the
            # PATH.
            os.environ["PATH"] = str(root / "Binaries") + os.pathsep + os.environ.get("PATH", "")
            
            """
        }
        return text
    }

    /// The command that generates the window's code for the page.
    private var generateCommand: [String] {
        ["sd-cli"] + generateArguments
    }

    /// What the build needs before it starts, as Python lists: the frontend compiled, or the window's code generated,
    /// and the pages packed into the cassette.
    private var preparation: [String] {
        var commands = [
            choices.usesVite ? #"[sys.executable, "Scripts/BuildFrontend.py"]"# : Self.python(generateCommand),
        ]
        if let packArguments {
            commands.append(Self.python(["sd-cli"] + packArguments))
        }
        return commands
    }

    /// What `preparation` does, in words, for the docstrings.
    private var preparationDescription: String {
        var steps =
            [
                choices
                    .usesVite ? "Compiles the frontend with BuildFrontend.py" :
                    "Generates the JavaScript of the window with sd-cli generate",
            ]
        if choices.usesCassette {
            steps.append(choices.usesVite ? "packs it into the cassette" : "packs the pages into the cassette")
        }
        return steps.joined(separator: ", ")
    }

    /// The commands of `Run.py` and `Distribute.py`, as a loop that stops at the first that fails.
    private static func runAll(_ commands: [String]) -> String {
        "for command in (\n" + commands.map { "    \($0),\n" }.joined() + """
        ):
            if subprocess.run(command).returncode != 0:
                sys.exit(1)
        
        """
    }

    // MARK: The scripts

    /// `Run.py`: what the build needs, and the debug build.
    var runScript: String {
        header("\(preparationDescription), and runs the debug build, which has no bundle.", imports: [
        ]) + prelude + "\n"
            + Self.runAll(preparation + [Self.python(["swift", "run", name])])
    }

    /// `Gen.py`: `sd-cli generate`, once.
    var genScript: String {
        let language = choices.emitsTypeScript ? "TypeScript" : "JavaScript"
        return header(
            "Runs sd-cli generate once, which generates the \(language) of the window from its Swift declarations.",
            imports: []
        ) + prelude + """
        
        sys.exit(subprocess.run(\(Self.python(generateCommand))).returncode)
        
        """
    }

    /// `HotGen.py`: `sd-cli generate`, watching the window's declarations.
    var hotGenScript: String {
        let language = choices.emitsTypeScript ? "TypeScript" : "JavaScript"
        return header(
            "Runs sd-cli generate with its watch option, which generates the \(language) of the window again whenever "
                + "its Swift declarations change.",
            imports: []
        ) + prelude + """
        
        try:
            sys.exit(subprocess.run(\(Self.python(generateCommand + ["-w"]))).returncode)
        except KeyboardInterrupt:
            pass
        
        """
    }

    /// `Distribute.py`: what the build needs, and `sd-cli bundle` with a profile of `Distribute.yaml`.
    var distributeScript: String {
        let docstring = "\(preparationDescription), and runs sd-cli bundle on this project, as a profile of "
            + "Distribute.yaml says.\n\n    Distribute.py [profile]\n\nWithout a profile, it asks which one to use, among "
            + "those that this machine can build: Swift doesn't cross-compile."
        return header(docstring, imports: ["platform", "re"]) + prelude + #"""
        formats = {"MacOSAppBundle": "Darwin", "WindowsExeFolder": "Windows", "LinuxElfFolder": "Linux"}
        
        
        def read_profiles():
            """Returns the profiles of Distribute.yaml: name -> (parents, formats that its own keys give)."""
            profiles = {}
            current = None
            for line in Path("Distribute.yaml").read_text(encoding="utf-8").splitlines():
                header = re.match(r'^(?:"([^"]+)"|([^\s#"][^:]*)):\s*$', line)
                if header:
                    name, _, parents = (header.group(1) or header.group(2)).partition(":")
                    current = name.strip()
                    profiles[current] = ([p.strip() for p in parents.split(",") if p.strip()], set())
                elif current:
                    key = re.match(r"^\s+(\w+):", line)
                    if key and key.group(1) in formats:
                        profiles[current][1].add(key.group(1))
            return profiles
        
        
        def platforms_of(name, profiles):
            """Returns the platforms of the formats that a profile has, its own or inherited."""
            parents, own = profiles[name]
            found = {formats[f] for f in own}
            for parent in parents:
                found |= platforms_of(parent, profiles)
            return found
        
        
        profiles = read_profiles()
        buildable = [n for n in profiles if platform.system() in platforms_of(n, profiles)]
        
        if len(sys.argv) > 1:
            profile = sys.argv[1]
        elif not buildable:
            sys.exit(f"No profile of Distribute.yaml makes a distributable on {platform.system()}.")
        else:
            for number, name in enumerate(buildable, 1):
                print(f"{number}. {name}")
            answer = input("Profile: ").strip()
            profile = buildable[int(answer) - 1] if answer.isdigit() and 0 < int(answer) <= len(buildable) else answer
        
        
        """# + Self.runAll(preparation) + #"""
        sys.exit(subprocess.run(["sd-cli", "bundle", "-p", profile, "-o", "Distributables", "--force"]).returncode)
        
        """#
    }

    /// `BuildFrontend.py`: `sd-cli generate`, `npm ci` if needed, and Vite's build into the pages' directory.
    var buildFrontendScript: String {
        let language = choices.emitsTypeScript ? "TypeScript" : "JavaScript"
        let destination = choices.usesCassette
            ? "which Run.py and Distribute.py pack into the cassette"
            : "which the Swift package copies into its resources"
        let docstring = "Compiles the frontend, from FrontendSource into \(pagesDirectory), \(destination).\n\nIt "
            + "generates the \(language) of the window with sd-cli generate, installs the frontend's dependencies if "
            + "they're missing, empties the destination, keeping its .gitignore, and builds the pages with Vite."
        return header(docstring, imports: ["shutil"]) + prelude + """
        source = Path("FrontendSource")
        destination = Path(\(Text.quoted(pagesDirectory)))
        npm = shutil.which("npm")
        if npm is None:
            sys.exit("npm isn't on the PATH: install Node.js, which has it.")
        
        
        def run(command, cwd="."):
            \"\"\"Runs a command, and stops the script if it fails.\"\"\"
            if subprocess.run(command, cwd=cwd).returncode != 0:
                sys.exit(1)
        
        
        run(\(Self.python(generateCommand)))
        if not (source / "node_modules").is_dir():
            run([npm, "ci"], source)
        
        destination.mkdir(parents=True, exist_ok=True)
        for item in destination.iterdir():
            if item.name != ".gitignore":
                shutil.rmtree(item) if item.is_dir() else item.unlink()
        
        run([npm, "run", "build"], source)
        
        """
    }

    /// `HotRunFrontend.py`: Vite's development server, and the page in the browser.
    var hotRunFrontendScript: String {
        var docstring = "Runs Vite's development server, with hot module replacement, and opens the page in the browser."
            + "\n\nThe server is at http://localhost:5173. Stop it with Ctrl+C. In the browser, the page has no "
            + "application to talk to."
        if choices.isHotReloadable {
            docstring += " HotRun.py runs the server with the application, which shows the page instead of the browser."
        }
        return header(docstring, imports: ["shutil", "threading", "webbrowser"]) + prelude + """
        source = Path("FrontendSource")
        npm = shutil.which("npm")
        if npm is None:
            sys.exit("npm isn't on the PATH: install Node.js, which has it.")
        
        if subprocess.run(\(Self.python(generateCommand))).returncode != 0:
            sys.exit(1)
        if not (source / "node_modules").is_dir() and subprocess.run([npm, "ci"], cwd=source).returncode != 0:
            sys.exit(1)
        
        threading.Timer(1.5, webbrowser.open, ["http://localhost:5173/"]).start()
        try:
            sys.exit(subprocess.run([npm, "run", "dev", "--", "--clearScreen", "false"], cwd=source).returncode)
        except KeyboardInterrupt:
            pass
        
        """
    }

    /// `HotRun.py`: Vite's development server, and the application with its `HotReloadable` trait.
    var hotRunScript: String {
        let docstring = "Runs Vite's development server and the application, built with its HotReloadable trait, which "
            + "shows the page from that server: the page updates as it's edited, with Vite's hot module replacement. "
            + "The server stops when the application quits."
        let preparing = choices.distribution == .linked
            ? """
            # The cassette is linked into the executable, so it must be there for the build to link, even though the
            # window shows the server's page: BuildFrontend.py, which also runs sd-cli generate, and sd-cli cassette
            # make it.
            for command in (
                [sys.executable, "Scripts/BuildFrontend.py"],
                \(Self.python(["sd-cli"] + (packArguments ?? []))),
            ):
                if subprocess.run(command).returncode != 0:
                    sys.exit(1)
            """
            : """
            if subprocess.run(\(Self.python(generateCommand))).returncode != 0:
                sys.exit(1)
            if not (source / "node_modules").is_dir() and subprocess.run([npm, "ci"], cwd=source).returncode != 0:
                sys.exit(1)
            """
        return header(docstring, imports: ["shutil", "time", "urllib.request"]) + prelude + """
        source = Path("FrontendSource")
        npm = shutil.which("npm")
        if npm is None:
            sys.exit("npm isn't on the PATH: install Node.js, which has it.")
        
        \(preparing)
        
        server = subprocess.Popen([npm, "run", "dev", "--", "--clearScreen", "false"], cwd=source)
        try:
            # The window loads the page as soon as it opens, so the server must answer first.
            for _ in range(100):
                try:
                    urllib.request.urlopen("http://localhost:5173/")
                    break
                except OSError:
                    time.sleep(0.1)
            else:
                sys.exit("Vite's development server didn't start.")
            # A build directory of its own, so that the trait doesn't make the everyday build start again.
            sys.exit(
                subprocess.run(
                    ["swift", "run", "--traits", "HotReloadable", "--scratch-path", ".build/HotRun", \(Text
            .quoted(name))]
                ).returncode
            )
        finally:
            server.terminate()
        
        """
    }

    /// `Format.py`: swiftformat on the Swift sources.
    var formatScript: String {
        header("Formats the Swift sources with swiftformat, as .swiftformat says.", imports: []) + prelude + """
        
        sys.exit(subprocess.run(["swiftformat", "Package.swift", "Sources", "Tests"]).returncode)
        
        """
    }

    /// `InstallTools.py`: SwiftDuet's tool, built from the version the package resolves to, into `Binaries`.
    var installToolsScript: String {
        let docstring = "Builds SwiftDuet's tool, sd-cli, from the version of SwiftDuet that the package resolves to, "
            + "and copies it into Binaries, which git ignores, where the other scripts look for it first.\n\nThe first "
            + "time, it takes a few minutes, mostly for swift-syntax, which sd-cli generate reads Swift with. Run it "
            + "again after changing the version of SwiftDuet."
        return header(docstring, imports: ["shutil"]) + """
        
        # The scripts work from the project's root, wherever they're started from.
        root = Path(__file__).resolve().parent.parent
        os.chdir(root)
        
        tool = "sd-cli"
        suffix = ".exe" if os.name == "nt" else ""
        
        if subprocess.run(["swift", "build", "-c", "release", "--product", tool]).returncode != 0:
            sys.exit(1)
        built = subprocess.run(
            ["swift", "build", "-c", "release", "--show-bin-path"], capture_output=True, text=True, check=True
        ).stdout.strip()
        
        Path("Binaries").mkdir(exist_ok=True)
        shutil.copy2(Path(built) / (tool + suffix), Path("Binaries") / (tool + suffix))
        print(f"Copied {tool} into Binaries")
        
        """
    }

    // MARK: README.md

    /// `Scripts/README.md`: what each script does and when to use it.
    var scriptsReadme: String {
        let language = choices.emitsTypeScript ? "TypeScript" : "JavaScript"
        let sdCliRequirement = choices.installsTools
            ? "built into `Binaries/` by `InstallTools.py` (scripts check `Binaries/` first, then `PATH`)."
            : "must be on your `PATH`."

        var requirements = [
            "- **Python 3**",
            "- **`sd-cli`** — \(sdCliRequirement)",
        ]
        if choices.usesVite {
            requirements.append("- **Node.js and `npm`** — for building and serving the frontend.")
        }
        if choices.swiftFormat {
            requirements.append("- **`swiftformat`** — for `Format.py`.")
        }

        let runPrep = (choices.usesVite ? "Builds the frontend" : "Generates the JavaScript window bindings")
            + (choices.usesCassette ? ", packs `Sources/Frontend/` into the cassette, and " : " and ")
            + "launches a debug build via `swift run`."

        var rows: [(String, String)] = [
            ("Run.py", runPrep),
        ]
        if choices.isHotReloadable {
            rows.append((
                "HotRun.py",
                "Starts the Vite dev server and runs the app with the `HotReloadable` trait so frontend changes update live inside the app window."
            ))
        }
        rows.append((
            "Distribute.py [profile]",
            "Runs the same preparation steps as `Run.py`, then packages a distributable into `Distributables/` with `sd-cli bundle`. If `[profile]` is omitted, prompts you to pick one of the `Distribute.yaml` profiles supported on the current OS."
        ))
        if choices.usesVite {
            rows.append((
                "BuildFrontend.py",
                "Generates the \(language) window bindings, installs `npm` dependencies if missing, and builds `FrontendSource/` with Vite into `\(pagesDirectory)/`."
            ))
            rows.append((
                "HotRunFrontend.py",
                "Starts the Vite dev server with hot module replacement and opens it in your browser to work on the UI without the Swift app."
            ))
        }
        rows.append((
            "Gen.py",
            "Runs `sd-cli generate` once to update `\(bridgePath)` from your Swift `@Exposed` window declarations."
        ))
        rows.append((
            "HotGen.py",
            "Runs `sd-cli generate` in watch mode to update `\(bridgePath)` automatically whenever your Swift window declarations change."
        ))
        if choices.swiftFormat {
            rows.append((
                "Format.py",
                "Formats `Package.swift`, `Sources/`, and `Tests/` with `swiftformat` using `.swiftformat`."
            ))
        }
        if choices.installsTools {
            rows.append((
                "InstallTools.py",
                "Builds `sd-cli` from the resolved SwiftDuet version in `Package.swift` into `Binaries/`. Run this after cloning or updating SwiftDuet."
            ))
        }

        var footer = ""
        if choices.usesVite || choices.usesCassette {
            let ungenerated = switch (choices.usesVite, choices.usesCassette) {
            case (true, true):
                "The compiled frontend (`\(pagesDirectory)/`) and cassette (`\(cassettePath ?? "")`) are"
            case (true, false):
                "The compiled frontend (`\(pagesDirectory)/`) is"
            case (false, true):
                "The packed cassette (`\(cassettePath ?? "")`) is"
            case (false, false):
                ""
            }
            footer = "\n\nNote: \(ungenerated) not committed to git. Run `Scripts/Run.py` or `Scripts/Distribute.py` before invoking `swift build` or `swift run` directly."
        }

        let tableRows = rows.map { "| `\($0.0)` | \($0.1) |" }.joined(separator: "\n")
        return """
        # Scripts

        Helper scripts for running, developing, and packaging the app. They always run from the project root, so you can invoke them from any directory (e.g., `python3 Scripts/Run.py`).

        ## Requirements

        \(requirements.joined(separator: "\n"))

        ## Available Scripts

        | Script | Description |
        |---|---|
        \(tableRows)\(footer)

        """
    }
}
