@AGENTS.md

## Instructions for ui components

- For bottomsheets use @gorhom/bottom-sheet
- For buttons use pressto from [pressto github](https://github.com/enzomanuelmangano/pressto.git)
- For styling use nativewind v5
- For ui components except for the button use react-native-reusables
- For icons always use `DynamicIcon` from `@/components/dynamic-icon` (`@expo/vector-icons` families, e.g. `<DynamicIcon family="Ionicons" name="add" className="size-4" />`). Don't add lucide-react-native or other icon packages. When adding a react-native-reusables component, replace its lucide `Icon` usages with `DynamicIcon`; it reads `TextClassContext`, so it inherits the parent's text colour like reusables' `Icon` did.

## Instruction for SQLite

- The models will go inside db/models folder
- Create models in their respective ```.models.ts``` file but export all the models from a ```schema.ts``` file
- Queries and mutations fill have their respective ```db/queries/.queries.ts``` and ```db/mutations/.mutations.ts``` fileds respectively.
