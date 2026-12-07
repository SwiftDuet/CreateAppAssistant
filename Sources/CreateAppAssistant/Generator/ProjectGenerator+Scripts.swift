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
    private var sdgenCommand: [String] {
        ["sdgen"] + sdgenArguments
    }

    /// What the build needs before it starts, as Python lists: the frontend compiled, or the window's code generated,
    /// and the pages packed into the cassette.
    private var preparation: [String] {
        var commands = [choices.usesVite ? #"[sys.executable, "Scripts/BuildFrontend.py"]"# : Self.python(sdgenCommand)]
        if let packArguments {
            commands.append(Self.python(["sdcassette"] + packArguments))
        }
        return commands
    }

    /// What `preparation` does, in words, for the docstrings.
    private var preparationDescription: String {
        var steps =
            [
                choices
                    .usesVite ? "Compiles the frontend with BuildFrontend.py" :
                    "Generates the JavaScript of the window with sdgen",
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

    /// `Gen.py`: sdgen, once.
    var genScript: String {
        let language = choices.emitsTypeScript ? "TypeScript" : "JavaScript"
        return header(
            "Runs sdgen once, which generates the \(language) of the window from its Swift declarations.",
            imports: []
        ) + prelude + """
        
        sys.exit(subprocess.run(\(Self.python(sdgenCommand))).returncode)
        
        """
    }

    /// `HotGen.py`: sdgen, watching the window's declarations.
    var hotGenScript: String {
        let language = choices.emitsTypeScript ? "TypeScript" : "JavaScript"
        return header(
            "Runs sdgen with its watch option, which generates the \(language) of the window again whenever its Swift "
                + "declarations change.",
            imports: []
        ) + prelude + """
        
        try:
            sys.exit(subprocess.run(\(Self.python(sdgenCommand + ["-w"]))).returncode)
        except KeyboardInterrupt:
            pass
        
        """
    }

    /// `Distribute.py`: what the build needs, and sdbundler with a profile of `Distribute.yaml`.
    var distributeScript: String {
        let docstring = "\(preparationDescription), and runs sdbundler on this project, as a profile of "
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
        sys.exit(subprocess.run(["sdbundler", "-p", profile, "-o", "Distributables", "--force"]).returncode)
        
        """#
    }

    /// `BuildFrontend.py`: sdgen, `npm ci` if needed, and Vite's build into the pages' directory.
    var buildFrontendScript: String {
        let language = choices.emitsTypeScript ? "TypeScript" : "JavaScript"
        let destination = choices.usesCassette
            ? "which Run.py and Distribute.py pack into the cassette"
            : "which the Swift package copies into its resources"
        let docstring = "Compiles the frontend, from FrontendSource into \(pagesDirectory), \(destination).\n\nIt "
            + "generates the \(language) of the window with sdgen, installs the frontend's dependencies if they're "
            + "missing, empties the destination, keeping its .gitignore, and builds the pages with Vite."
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
        
        
        run(\(Self.python(sdgenCommand)))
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
        
        if subprocess.run(\(Self.python(sdgenCommand))).returncode != 0:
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
            # window shows the server's page: BuildFrontend.py, which also runs sdgen, and sdcassette make it.
            for command in (
                [sys.executable, "Scripts/BuildFrontend.py"],
                \(Self.python(["sdcassette"] + (packArguments ?? []))),
            ):
                if subprocess.run(command).returncode != 0:
                    sys.exit(1)
            """
            : """
            if subprocess.run(\(Self.python(sdgenCommand))).returncode != 0:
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

    /// `InstallTools.py`: SwiftDuet's tools, built from the version the package resolves to, into `Binaries`.
    var installToolsScript: String {
        let docstring = "Builds SwiftDuet's tools, sdgen, sdcassette and sdbundler, from the version of SwiftDuet that "
            + "the package resolves to, and copies them into Binaries, which git ignores, where the other scripts look "
            + "for them first.\n\nThe first time, it takes a few minutes, mostly for sdgen, which reads Swift with "
            + "swift-syntax. Run it again after changing the version of SwiftDuet."
        return header(docstring, imports: ["shutil"]) + """
        
        # The scripts work from the project's root, wherever they're started from.
        root = Path(__file__).resolve().parent.parent
        os.chdir(root)
        
        tools = ["sdgen", "sdcassette", "sdbundler"]
        suffix = ".exe" if os.name == "nt" else ""
        
        for tool in tools:
            if subprocess.run(["swift", "build", "-c", "release", "--product", tool]).returncode != 0:
                sys.exit(1)
        built = subprocess.run(
            ["swift", "build", "-c", "release", "--show-bin-path"], capture_output=True, text=True, check=True
        ).stdout.strip()
        
        Path("Binaries").mkdir(exist_ok=True)
        for tool in tools:
            shutil.copy2(Path(built) / (tool + suffix), Path("Binaries") / (tool + suffix))
            print(f"Copied {tool} into Binaries")
        
        """
    }

    // MARK: README.md

    /// `Scripts/README.md`: what each script does and when to use it.
    var scriptsReadme: String {
        var needs = ["`sdgen`"]
        if choices.usesCassette {
            needs.append("`sdcassette`")
        }
        needs.append("`sdbundler`")
        if choices.usesVite {
            needs.append("Node.js with `npm`")
        }
        needs.append("Python 3")
        let tools = choices.installsTools
            ? " `InstallTools.py` builds SwiftDuet's tools into `Binaries`, where the scripts look for them first, and then on the `PATH`."
            : " SwiftDuet's tools must be on the `PATH`."
        var rows: [(String, String)] = []
        if choices.usesVite {
            rows.append((
                "BuildFrontend.py",
                "Compiles the frontend: generates the \(choices.emitsTypeScript ? "TypeScript" : "JavaScript") of the "
                    + "window with `sdgen`, installs the dependencies if they're missing, and builds the pages with Vite "
                    + "from `FrontendSource` into `\(pagesDirectory)`. Use it after changing the frontend."
            ))
            rows.append((
                "HotRunFrontend.py",
                "Runs Vite's development server, with hot module replacement, and opens the page in the browser. Use it "
                    + "to work on the frontend alone."
            ))
        }
        if choices.isHotReloadable {
            rows.append((
                "HotRun.py",
                "Runs Vite's development server and the application, built with its `HotReloadable` trait, which shows "
                    + "the page from that server. Use it to work on the frontend and the application together."
            ))
        }
        rows.append((
            "Gen.py",
            "Runs `sdgen` once, which generates the \(choices.emitsTypeScript ? "TypeScript" : "JavaScript") of the "
                + "window from its Swift declarations. Use it after changing them, when `HotGen.py` isn't running."
        ))
        rows.append((
            "HotGen.py",
            "Runs `sdgen` with its watch option, which generates the \(choices.emitsTypeScript ? "TypeScript" : "JavaScript") "
                + "of the window again whenever its Swift declarations change. Leave it running while you edit them."
        ))
        rows.append((
            "Run.py",
            "\(preparationDescription.replacingOccurrences(of: "with BuildFrontend.py", with: "with `BuildFrontend.py`")), "
                + "and runs the debug build, which has no bundle. Use it to try the application."
        ))
        rows.append((
            "Distribute.py [profile]",
            "Does what `Run.py` does before running, and then runs `sdbundler` on this project, into `Distributables`. "
                + "Without a profile, it asks which one to use, among those of `Distribute.yaml` that this machine can "
                + "build, because Swift doesn't cross-compile."
        ))
        if choices.swiftFormat {
            rows.append(("Format.py", "Formats the Swift sources with `swiftformat`, as `.swiftformat` says."))
        }
        if choices.installsTools {
            rows.append((
                "InstallTools.py",
                "Builds `sdgen`, `sdcassette` and `sdbundler` from the version of SwiftDuet that the package resolves "
                    + "to, into `Binaries`, which git ignores. Use it after cloning the repository, and after changing "
                    + "the version of SwiftDuet."
            ))
        }
        let introduction = "The scripts need \(Self.list(needs)). Run them from anywhere: they work from the project's "
            + "root.\(tools)"
        return "# Scripts\n\n"
            + introduction
            + "\n\n| Script | What it does and when to use it |\n|---|---|\n"
            + rows.map { "| `\($0.0)` | \($0.1) |" }.joined(separator: "\n")
            + "\n"
    }
}
