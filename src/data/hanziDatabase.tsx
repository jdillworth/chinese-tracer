import {deleteDatabaseAsync, SQLiteProvider, type SQLiteDatabase} from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';
import type {ReactNode} from 'react';

import {version} from '../../assets/data/hanzi.version.json';

/** Named by version so an app update with new data copies the new file instead of reusing the old one. */
const DATABASE_NAME = `hanzi-${version}.sqlite`;
const LAST_NAME_KEY = 'hanziDatabase';

// SQLiteProvider keys its Suspense promise by assetSource identity, including pre-mount retries.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro bundles assets through require().
const DATABASE_ASSET = {assetId: require('../../assets/data/hanzi.sqlite')};

async function removePreviousCopy(_db: SQLiteDatabase) {
	const previous = Storage.getItemSync(LAST_NAME_KEY);
	if (previous && previous !== DATABASE_NAME) {
		await deleteDatabaseAsync(previous).catch((error) => console.warn(`Couldn't delete old ${previous}`, error));
	}
	Storage.setItemSync(LAST_NAME_KEY, DATABASE_NAME);
}

/** The bundled read-only character data, copied out of the app bundle on first launch. */
export function HanziDatabaseProvider({children}: {children: ReactNode}) {
	return (
		<SQLiteProvider
			databaseName={DATABASE_NAME}
			assetSource={DATABASE_ASSET}
			onInit={removePreviousCopy}
			useSuspense
		>
			{children}
		</SQLiteProvider>
	);
}
