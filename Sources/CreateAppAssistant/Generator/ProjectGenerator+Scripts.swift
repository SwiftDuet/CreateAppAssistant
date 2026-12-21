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
        return scripts
    }

    // MARK: Pieces

    /// A list of Python, with each string in double quotes.
    private static func python(_ items: [String]) -> String {
        "[" + items.map { Text.quoted($0) }.joined(separator: ", ") + "]"
    }

    /// The items of a Python list, without its brackets, to put after others.
    private static func pythonArguments(_ items: [String]) -> String {
        items.map { Text.quoted($0) }.joined(separator: ", ")
    }

    /// The arguments that start Vite's dev server with the package manager, leaving the terminal's screen alone.
    private var devServer: [String] {
        choices.packageManager.script("dev", passing: ["--clearScreen", "false"])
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

    /// What every script does first: it moves to the project's root.
    private var prelude: String {
        """
        
        # Always run from the project root regardless of the caller's working directory.
        root = Path(__file__).resolve().parent.parent
        os.chdir(root)
        
        """
    }

    /// What the build needs before it starts, as Python lists: the frontend compiled, or the window's code generated,
    /// and the pages packed into the cassette.
    private var preparation: [String] {
        var commands = [
            choices.usesVite ? #"[sys.executable, "Scripts/BuildFrontend.py"]"# : Self.python(generateCommand),
        ]
        if let packCommand {
            commands.append(Self.python(packCommand))
        }
        return commands
    }

    /// Human-readable description of `preparation` for script docstrings.
    private var preparationDescription: String {
        var steps =
            [
                choices
                    .usesVite ? "Build the frontend with BuildFrontend.py" :
                    "Generate JavaScript window bindings with sd-cli generate",
            ]
        if choices.usesCassette {
            steps.append("pack the cassette")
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
        header("\(preparationDescription), and launch a debug build via swift run.", imports: [
        ]) + prelude + "\n"
            + Self.runAll(preparation + [Self.python(["swift", "run", name])])
    }

    /// `Gen.py`: run `sd-cli generate` once.
    var genScript: String {
        let language = choices.emitsTypeScript ? "TypeScript" : "JavaScript"
        return header(
            "Regenerate \(language) window bindings once from Swift @Exposed declarations.",
            imports: []
        ) + prelude + """
        
        sys.exit(subprocess.run(\(Self.python(generateCommand))).returncode)
        
        """
    }

    /// `HotGen.py`: run `sd-cli generate --watch`.
    var hotGenScript: String {
        let language = choices.emitsTypeScript ? "TypeScript" : "JavaScript"
        return header(
            "Watch Swift window declarations and regenerate \(language) bindings on every save.",
            imports: []
        ) + prelude + """
        
        try:
            sys.exit(subprocess.run(\(Self.python(generateCommand + ["-w"]))).returncode)
        except KeyboardInterrupt:
            pass
        
        """
    }

    /// `Distribute.py`: prepare assets and package a distributable with `sd-cli bundle`.
    var distributeScript: String {
        let docstring = "\(preparationDescription), and package a distributable using a profile from "
            + "Distribute.yaml.\n\n    Distribute.py [profile]\n\nIf no profile is specified, prompts you to choose "
            + "among the profiles supported on the current OS (Swift does not cross-compile)."
        return header(docstring, imports: ["platform", "re"]) + prelude + #"""
        formats = {"MacOSAppBundle": "Darwin", "WindowsExeFolder": "Windows", "LinuxElfFolder": "Linux"}
        
        
        def read_profiles():
            """Parse profiles from Distribute.yaml as name -> (parent_names, declared_formats)."""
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
            """Return the set of OS names targeted by a profile, including inherited profiles."""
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
            sys.exit(f"No profile in Distribute.yaml targets {platform.system()}.")
        else:
            for number, name in enumerate(buildable, 1):
                print(f"{number}. {name}")
            answer = input("Profile: ").strip()
            profile = buildable[int(answer) - 1] if answer.isdigit() and 0 < int(answer) <= len(buildable) else answer
        
        
        """# + Self.runAll(preparation) + #"""
        bundle = ["swift", "run", "sd-cli", "bundle", "-p", profile, "-o", "Distributables", "--force"]
        sys.exit(subprocess.run(bundle).returncode)
        
        """#
    }

    /// The lines of a script that find the package manager, or stop and say what to install.
    private func findPackageManager(for task: String) -> String {
        let manager = choices.packageManager
        return """
        manager = shutil.which(\(Text.quoted(manager.program)))
        if manager is None:
            sys.exit(\(Text.quoted("\(manager.program) was not found on PATH. \(manager.installation) to \(task).")))
        """
    }

    /// The test, in a script, of whether the frontend's dependencies are installed: `node_modules`, or Yarn's
    /// Plug'n'Play, which has none.
    private static let dependenciesInstalled = "(source / \"node_modules\").is_dir() or (source / \".pnp.cjs\").is_file()"

    /// `BuildFrontend.py`: generate bindings, install the frontend's packages if needed, and build with Vite.
    var buildFrontendScript: String {
        let language = choices.emitsTypeScript ? "TypeScript" : "JavaScript"
        let destination = choices.usesCassette
            ? "to be packed into the cassette by Run.py and Distribute.py"
            : "to be copied into the SwiftPM resource bundle"
        let docstring = "Build the Vite frontend from FrontendSource into \(pagesDirectory) (\(destination)).\n\n"
            + "Regenerates \(language) window bindings with sd-cli generate, installs the frontend's dependencies with "
            + "\(choices.packageManager.program) if missing, clears previous build output (preserving .gitignore), "
            + "and runs `\(([choices.packageManager.program] + choices.packageManager.script("build")).joined(separator: " "))`."
        return header(docstring, imports: ["shutil"]) + prelude + """
        source = Path("FrontendSource")
        destination = Path(\(Text.quoted(pagesDirectory)))
        \(findPackageManager(for: "build the frontend"))
        
        
        def run(command, cwd="."):
            \"\"\"Run a command and exit immediately if it returns a non-zero status.\"\"\"
            if subprocess.run(command, cwd=cwd).returncode != 0:
                sys.exit(1)
        
        
        run(\(Self.python(generateCommand)))
        if not (\(Self.dependenciesInstalled)):
            run([manager, \(Self.pythonArguments(choices.packageManager.restore))], source)
        
        destination.mkdir(parents=True, exist_ok=True)
        for item in destination.iterdir():
            if item.name != ".gitignore":
                shutil.rmtree(item) if item.is_dir() else item.unlink()
        
        run([manager, \(Self.pythonArguments(choices.packageManager.script("build")))], source)
        
        """
    }

    /// `HotRunFrontend.py`: start Vite's dev server and open it in the default browser.
    var hotRunFrontendScript: String {
        var docstring = "Start the Vite dev server with hot module replacement and open it in your browser."
            + "\n\nServes at http://localhost:5173 (press Ctrl+C to stop). Note that in a regular browser there is no "
            + "Swift backend connected."
        if choices.isHotReloadable {
            docstring += " Use HotRun.py to run the dev server connected to the native Swift app."
        }
        return header(docstring, imports: ["shutil", "threading", "webbrowser"]) + prelude + """
        source = Path("FrontendSource")
        \(findPackageManager(for: "run the dev server"))
        
        if subprocess.run(\(Self.python(generateCommand))).returncode != 0:
            sys.exit(1)
        if not (\(Self.dependenciesInstalled)) and subprocess.run(
            [manager, \(Self.pythonArguments(choices.packageManager.restore))], cwd=source
        ).returncode != 0:
            sys.exit(1)
        
        threading.Timer(1.5, webbrowser.open, ["http://localhost:5173/"]).start()
        try:
            sys.exit(subprocess.run([manager, \(Self.pythonArguments(devServer))], cwd=source).returncode)
        except KeyboardInterrupt:
            pass
        
        """
    }

    /// `HotRun.py`: start Vite's dev server and run the app with the `HotReloadable` trait.
    var hotRunScript: String {
        let docstring = "Start the Vite dev server and launch the app with the HotReloadable trait so frontend "
            + "edits reload live inside the native window. Stops the dev server automatically when the app exits."
        let preparing = choices.distribution == .linked
            ? """
            # Linked cassettes must exist on disk for Swift to link the C target, even when HotReloadable serves
            # pages from Vite instead. Build the frontend and pack the cassette first.
            for command in (
                [sys.executable, "Scripts/BuildFrontend.py"],
                \(Self.python(packCommand ?? [])),
            ):
                if subprocess.run(command).returncode != 0:
                    sys.exit(1)
            """
            : """
            if subprocess.run(\(Self.python(generateCommand))).returncode != 0:
                sys.exit(1)
            if not (\(Self.dependenciesInstalled)) and subprocess.run(
                [manager, \(Self.pythonArguments(choices.packageManager.restore))], cwd=source
            ).returncode != 0:
                sys.exit(1)
            """
        return header(docstring, imports: ["shutil", "time", "urllib.request"]) + prelude + """
        source = Path("FrontendSource")
        \(findPackageManager(for: "run the dev server"))
        
        \(preparing)
        
        server = subprocess.Popen([manager, \(Self.pythonArguments(devServer))], cwd=source)
        try:
            # Wait until Vite is accepting requests before launching the app window.
            for _ in range(100):
                try:
                    urllib.request.urlopen("http://localhost:5173/")
                    break
                except OSError:
                    time.sleep(0.1)
            else:
                sys.exit("Vite's development server failed to start.")
            # Use a separate scratch path so toggling HotReloadable doesn't invalidate regular builds.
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

    /// `Format.py`: format Swift sources with swiftformat.
    var formatScript: String {
        header("Format Swift sources with swiftformat using .swiftformat.", imports: []) + prelude + """
        
        sys.exit(subprocess.run(["swiftformat", "Package.swift", "Sources", "Tests"]).returncode)
        
        """
    }

    // MARK: README.md

    /// `Scripts/README.md`: what each script does and when to use it.
    var scriptsReadme: String {
        let language = choices.emitsTypeScript ? "TypeScript" : "JavaScript"

        var requirements = [
            "- **Swift 6.4** or newer.",
            "- **Python 3**.",
        ]
        if choices.usesVite {
            requirements.append("- **\(choices.packageManager.requirement)** — for building and serving the frontend.")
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
                "Generates the \(language) window bindings, installs the frontend's dependencies with `\(choices.packageManager.program)` if missing, and builds `FrontendSource/` with Vite into `\(pagesDirectory)/`."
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

        No global `sd-cli` installation is needed: every script runs `swift run sd-cli`, which compiles the exact version pinned in `Package.swift`. The first run (and the first run after updating SwiftDuet) takes a minute or two while SwiftPM builds the CLI.

        ## Available Scripts

        | Script | Description |
        |---|---|
        \(tableRows)\(footer)

        """
    }
}
